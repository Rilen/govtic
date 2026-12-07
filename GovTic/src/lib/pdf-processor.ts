import type {
  DataDiscipline,
  EvolutionEvent,
  GovticEntity,
  GovticOccurrence,
  MilestoneType,
  ProcessedDocument,
} from '@/types';
import {
  DISCIPLINE_KEYWORDS,
  DATE_PATTERNS,
  MONTH_MAP,
  GOVTIC_ENTITIES,
  MILESTONE_PATTERNS,
  classifyTrack,
  type NomeacaoEstruturada,
  type NomeacaoAcao,
} from '@/lib/domain';

/**
 * Classifica o contexto de uma ocorrência GOVTIC em uma das 4 disciplinas de dados.
 * Retorna a disciplina com maior pontuação de match de palavras-chave.
 */
function classifyContext(context: string): DataDiscipline {
  const lowerContext = context.toLowerCase();
  let bestMatch: DataDiscipline = 'Análise de Dados';
  let maxScore = 0;

  for (const discipline of Object.keys(DISCIPLINE_KEYWORDS) as DataDiscipline[]) {
    let score = 0;
    for (const keyword of DISCIPLINE_KEYWORDS[discipline]) {
      const regex = new RegExp(`\\b${keyword.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      const matches = lowerContext.match(regex);
      if (matches) {
        score += matches.length;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = discipline;
    }
  }

  return bestMatch;
}

/**
 * Classifica o tipo de marco evolutivo com base nos padrões de regex por tipo.
 */
function classifyMilestoneType(context: string): MilestoneType {
  const lowerContext = context.toLowerCase();
  let bestMatch: MilestoneType = 'Outro';
  let maxScore = 0;

  for (const [type, patterns] of Object.entries(MILESTONE_PATTERNS)) {
    let score = 0;
    for (const pattern of patterns) {
      const matches = lowerContext.match(pattern);
      if (matches) {
        score += matches.length;
      }
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = type as MilestoneType;
    }
  }

  return bestMatch;
}

/**
 * Extrai entidades organizacionais mencionadas no texto.
 */
function extractEntities(text: string): GovticEntity[] {
  const found: GovticEntity[] = [];
  const lowerText = text.toLowerCase();

  for (const entity of GOVTIC_ENTITIES) {
    const entityLower = entity.toLowerCase();
    if (lowerText.includes(entityLower)) {
      found.push(entity);
    }
  }

  return found;
}

/**
 * Extrai datas de um texto usando múltiplos padrões de regex.
 * Retorna datas normalizadas com texto original e posição.
 */
function extractDates(text: string): Array<{ date: string; originalText: string; position: number }> {
  const results: Array<{ date: string; originalText: string; position: number }> = [];

  for (const pattern of DATE_PATTERNS) {
    let match;
    pattern.lastIndex = 0;
    while ((match = pattern.exec(text)) !== null) {
      const originalText = match[0];
      const position = match.index;
      let normalizedDate = '';

      if (match.length === 4 && match[1] && match[2] && match[3]) {
        // DD/MM/YYYY format
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        const year = match[3];
        normalizedDate = `${year}-${month}-${day}`;
      } else if (match.length === 3 && match[1] && match[2]) {
        // MM/YYYY format
        const month = match[1].padStart(2, '0');
        const year = match[2];
        normalizedDate = `${year}-${month}`;
      } else if (match.length === 2 && match[1]) {
        // YYYY or month name format
        if (MONTH_MAP[match[1].toLowerCase()]) {
          // Month name format: "janeiro de 2024"
          const month = MONTH_MAP[match[1].toLowerCase()];
          const year = match[2];
          normalizedDate = `${year}-${month}`;
        } else {
          // Just year
          normalizedDate = match[1];
        }
      }

      if (normalizedDate) {
        results.push({ date: normalizedDate, originalText, position });
      }
    }
  }

  // Deduplicate by position (keep first match at each position)
  const unique = results.filter((item, index, self) =>
    index === self.findIndex(t => t.position === item.position)
  );

  return unique.sort((a, b) => a.position - b.position);
}

/**
 * Extrai contexto ao redor de uma posição no texto.
 */
function extractContext(text: string, position: number, windowSize = 300): string {
  const start = Math.max(0, position - windowSize);
  const end = Math.min(text.length, position + windowSize);
  return text.slice(start, end).trim();
}

/**
 * Extrai eventos evolutivos de um texto contendo ocorrências de GOVTIC.
 * Agrupa posições próximas em blocos, classifica cada bloco e gera resumo.
 */
function extractEvolutionEvents(
  fullText: string,
  govticPositions: number[],
  uploadDate?: Date
): EvolutionEvent[] {
  if (govticPositions.length === 0) return [];

  const dates = extractDates(fullText);
  const uploadDateStr = uploadDate ? uploadDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

  // Agrupar posições próximas em blocos (gap <= 600 chars)
  const blocks: Array<{ start: number; end: number; positions: number[] }> = [];
  govticPositions.sort((a, b) => a - b);

  let currentBlock = {
    start: Math.max(0, govticPositions[0] - 300),
    end: govticPositions[0] + 300,
    positions: [govticPositions[0]],
  };

  for (let i = 1; i < govticPositions.length; i++) {
    const pos = govticPositions[i];
    const blockStart = Math.max(0, pos - 300);
    const blockEnd = Math.min(fullText.length, pos + 300);

    // Se esta posição está próxima do bloco atual, mesclar
    if (blockStart <= currentBlock.end + 600) {
      currentBlock.end = Math.max(currentBlock.end, blockEnd);
      currentBlock.positions.push(pos);
    } else {
      blocks.push(currentBlock);
      currentBlock = { start: blockStart, end: blockEnd, positions: [pos] };
    }
  }
  blocks.push(currentBlock);

  const events: EvolutionEvent[] = [];

  for (const block of blocks) {
    // Extrair texto do bloco (mesclado)
    const blockText = fullText.slice(Math.max(0, block.start), Math.min(fullText.length, block.end));

    const discipline = classifyContext(blockText);
    const milestoneType = classifyMilestoneType(blockText);
    const entities = extractEntities(blockText);

    // Encontrar data mais próxima do centro do bloco
    const blockCenter = (block.start + block.end) / 2;
    let closestDate = '';
    let closestDateText = '';
    let minDistance = Infinity;

    for (const dateInfo of dates) {
      const distance = Math.abs(dateInfo.position - blockCenter);
      if (distance < minDistance && distance < 800) {
        minDistance = distance;
        closestDate = dateInfo.date;
        closestDateText = dateInfo.originalText;
      }
    }

    if (!closestDate && dates.length > 0) {
      closestDate = dates[0].date;
      closestDateText = dates[0].originalText;
    }

    if (!closestDate) {
      closestDate = uploadDateStr;
      closestDateText = 'Data de upload';
    }

    // Gerar resumo do bloco
    const summary = generateSummary(blockText);

    events.push({
      id: '',
      documentId: '',
      documentFilename: '',
      referenceDate: closestDate || uploadDateStr,
      extractedDateText: closestDateText,
      milestoneType,
      entities,
      summary,
      discipline,
      context: blockText.slice(0, 800),
      position: block.start,
      mentionCount: block.positions.length,
      track: classifyTrack(blockText, milestoneType),
      nomeacoes:
        classifyTrack(blockText, milestoneType) === 'equipe'
          ? extractNomeacoes(blockText, summary, closestDateText)
          : undefined,
    });
  }

  // Deduplicar eventos muito similares
  return deduplicateEvents(events);
}

/**
 * Gera um resumo curto a partir de um contexto de texto.
 */
function generateSummary(context: string): string {
  const sentences = context.split(/[.!?]+/).filter(s => s.trim().length > 10);
  let summary = sentences[0]?.trim() || 'Evento identificado';

  // Truncate if too long
  if (summary.length > 150) {
    summary = summary.slice(0, 147) + '...';
  }

  return summary;
}

/**
 * Remove eventos duplicados (mesma data, tipo e resumo similar).
 * Mantém sempre o primeiro evento e limita a 50 para evitar overflow no Mermaid.
 */
function deduplicateEvents(events: EvolutionEvent[]): EvolutionEvent[] {
  if (events.length === 0) return events;

  const unique: EvolutionEvent[] = [events[0]]; // Sempre manter o primeiro evento

  for (let i = 1; i < events.length; i++) {
    const event = events[i];
    const isDuplicate = unique.some(existing =>
      existing.referenceDate === event.referenceDate &&
      existing.milestoneType === event.milestoneType &&
      similarity(existing.summary, event.summary) > 0.9 // Mais restritivo: só remove se quase idêntico
    );

    if (!isDuplicate) {
      unique.push(event);
    }
  }

  // Limitar a 50 eventos para evitar overflow no Mermaid
  return unique.slice(0, 50);
}

/**
 * Calcula similaridade de Jaccard entre duas strings.
 */
function similarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/));
  const wordsB = new Set(b.toLowerCase().split(/\s+/));

  let intersection = 0;
  for (const word of wordsA) {
    if (wordsB.has(word)) intersection++;
  }

  const union = wordsA.size + wordsB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

/**
 * Linhas de lixo/cabeçalho que não são servidores reais.
 */
const LINHAS_RUIDO = [
  'anexo único',
  'riodasostras',
  'servidor|matrícula',
  'servidor|matricula',
  'nome|matrícula',
  'nome|matricula',
  'iii|fga3|gabinete',
];

function isLinhaRuido(linha: string): boolean {
  const lower = linha.toLowerCase().trim();
  return LINHAS_RUIDO.some((ruido) => lower.includes(ruido));
}

/**
 * Detecta a ação de nomeação/designação/exoneração/dispensa a partir de
 * cabeçalhos de seção do Diário Oficial (ex.: "NOMEAÇÃO DE SERVIDOR",
 * "EXONERAÇÃO", "DISPENSA DE FUNÇÃO GRATIFICADA").
 */
function detectarAcaoSecao(texto: string): NomeacaoAcao | null {
  const lower = texto.toLowerCase();
  const acoes: Array<{ palavra: string; acao: NomeacaoAcao }> = [
    { palavra: 'exoneração', acao: 'Exoneração' },
    { palavra: 'exoneracao', acao: 'Exoneração' },
    { palavra: 'dispensa', acao: 'Dispensa' },
    { palavra: 'dispensar', acao: 'Dispensa' },
    { palavra: 'designação', acao: 'Designação' },
    { palavra: 'designacao', acao: 'Designação' },
    { palavra: 'designar', acao: 'Designação' },
    { palavra: 'nomeação', acao: 'Nomeação' },
    { palavra: 'nomeacao', acao: 'Nomeação' },
    { palavra: 'nomear', acao: 'Nomeação' },
    { palavra: 'nomeia', acao: 'Nomeação' },
  ];
  for (const a of acoes) {
    if (lower.includes(a.palavra)) return a.acao;
  }
  return null;
}

/**
 * Mapeia a lotação/cargo/sigla para uma unidade do organograma GOVTIC.
 */
function mapearUnidadeSigla(cargoFuncao: string, lotaçao?: string): string | undefined {
  const texto = `${cargoFuncao} ${lotaçao || ''}`.toLowerCase();

  // Núcleos (Nível 5)
  if (texto.includes('niser') || texto.includes('infraestrutura de servidores'))
    return 'NUISER';
  if (texto.includes('nustec') || texto.includes('suporte técnico')) return 'NUSTEC';
  if (texto.includes('nurlsi') || texto.includes('rede física'))
    return 'NURLSI';
  if (texto.includes('nudesa') || texto.includes('desenvolvimento de sistemas'))
    return 'NUDESA';

  // Gerências (Nível 4)
  if (texto.includes('gessinf') || texto.includes('infraestrutura, suporte'))
    return 'GESSINF';
  if (texto.includes('gegenf') || texto.includes('governança e tecnologia financeira'))
    return 'GEGTFI';
  if (texto.includes('gestec') || texto.includes('sistemas e soluções'))
    return 'GESTEC';
  if (texto.includes('getae') || texto.includes('educação'))
    return 'GETAE';
  if (texto.includes('gesdsa') || texto.includes('saúde')) return 'GESDSA';

  // Coordenadorias (Nível 3)
  if (texto.includes('coordi') || texto.includes('transformação digital'))
    return 'COORDI';
  if (texto.includes('coorti') || texto.includes('inovação digital'))
    return 'COORTI';

  // Superintendências (Nível 2)
  if (texto.includes('susti') || texto.includes('soluções de tecnologia'))
    return 'SUSTI';
  if (texto.includes('suprodi') || texto.includes('processos digitais'))
    return 'SUPRODI';

  // Gabinete / Subsecretaria / CGTI
  if (texto.includes('gabinete') || texto.includes('gab ')) return 'GAB';
  if (texto.includes('subsecretaria')) return 'SUBGOVTIC';
  if (texto.includes('cgti') || texto.includes('comitê gestor')) return 'CGTI';

  // Lotação genérica GOVTIC
  if (texto.includes('govtic')) return 'GOVTIC';

  return undefined;
}

/**
 * Extrai nomeações/designações/exonerações/dispensas estruturadas de um contexto.
 * Suporta formato tabular com pipe: NOME|MATRÍCULA/CPF|CARGO|SIMBOLOGIA|LOTAÇÃO
 * e texto corrido de portaria.
 */
export function extractNomeacoes(context: string, atoNormativo: string, dataPublicacao?: string): NomeacaoEstruturada[] {
  const resultados: NomeacaoEstruturada[] = [];
  const acaoSecao = detectarAcaoSecao(context);

  // --- Formato tabular com pipe: NOME|MATRÍCULA|CARGO|SIMBOLOGIA|LOTAÇÃO ---
  const linhas = context.split(/\n/);
  for (const linhaOriginal of linhas) {
    const linha = linhaOriginal.trim();
    if (!linha.includes('|')) continue;
    if (isLinhaRuido(linha)) continue;

    const celulas = linha.split('|').map((c) => c.trim()).filter(Boolean);
    if (celulas.length < 3) continue;

    const nome = celulas[0];
    // Descarta se o "nome" não parece uma pessoa física (números, siglas soltas, ruído)
    if (!nome || nome.length < 3 || /^\d+$/.test(nome)) continue;
    if (/^(servidor|matrícula|matricula|nome|cargo|função|funcao|lotação|lotacao|simbologia|iii|iv|v|vi|vii|viii|ix|x)$/i.test(nome))
      continue;

    const matriculaCpf = celulas[1] || undefined;
    const cargoFuncao = celulas[2] || '';
    const simbologia = celulas[3] || undefined;
    const lotaçao = celulas[4] || undefined;
    const unidadeSigla = mapearUnidadeSigla(cargoFuncao, lotaçao) || lotaçao;

    resultados.push({
      nome,
      matriculaCpf,
      cargoFuncao,
      simbologia,
      unidadeSigla,
      unidadeNome: undefined,
      acao: acaoSecao ?? 'Nomeação',
      atoNormativo,
      dataPublicacao,
    });
  }

  if (resultados.length > 0) return resultados;

  // --- Fallback: texto corrido de portaria ---
  const acoes: Array<{ palavra: string; acao: NomeacaoAcao }> = [
    { palavra: 'nomeia', acao: 'Nomeação' },
    { palavra: 'nomeação', acao: 'Nomeação' },
    { palavra: 'nomeacao', acao: 'Nomeação' },
    { palavra: 'nomear', acao: 'Nomeação' },
    { palavra: 'exonera', acao: 'Exoneração' },
    { palavra: 'exoneração', acao: 'Exoneração' },
    { palavra: 'exoneracao', acao: 'Exoneração' },
    { palavra: 'exonerar', acao: 'Exoneração' },
    { palavra: 'designa', acao: 'Designação' },
    { palavra: 'designação', acao: 'Designação' },
    { palavra: 'designacao', acao: 'Designação' },
    { palavra: 'designar', acao: 'Designação' },
    { palavra: 'dispensa', acao: 'Dispensa' },
    { palavra: 'dispensar', acao: 'Dispensa' },
  ];

  const partes = context.split(/[.;\n\r]/);
  for (const parte of partes) {
    const pLower = parte.toLowerCase();
    const acaoEncontrada = acoes.find((a) => pLower.includes(a.palavra));
    if (!acaoEncontrada) continue;

    const simbologiaMatch = parte.match(/\b(SM|CAE|CASS|CNE|FGGA|FGES|FGDA|FGA|FG3|FG2|FG1|FG)\b/gi);
    const simbologia = simbologiaMatch ? simbologiaMatch[0] : undefined;

    let nome = '';
    const idx = pLower.indexOf(acaoEncontrada.palavra);
    if (idx !== -1) {
      const aposAcao = parte.slice(idx + acaoEncontrada.palavra.length);
      const nomeMatch = aposAcao.match(/([A-ZÁÊÇÔ][a-zàáâãèéêìíîòóôõùúûç]+(?:\s+[A-ZÁÊÇÔ][a-zàáâãèéêìíîòóôõùúûç]+){1,4})/);
      if (nomeMatch) nome = nomeMatch[1].trim();
    }

    const cpfMatch = parte.match(/\d{3}\.\d{3}\.\d{3}-\d{2}/);
    const matriculaMatch = parte.match(/\b\d{4,12}\b/);

    resultados.push({
      nome: nome || 'Servidor não identificado',
      matriculaCpf: cpfMatch ? cpfMatch[0] : matriculaMatch?.[0],
      cargoFuncao: '',
      simbologia,
      unidadeSigla: undefined,
      unidadeNome: undefined,
      acao: acaoEncontrada.acao,
      atoNormativo,
      dataPublicacao,
    });
  }

  return resultados;
}

/**
 * Processa um buffer de PDF buffer, extrai texto, ocorrências de GOVTIC
 * e eventos evolutivos.
 */
export async function processPdf(buffer: Buffer, filename: string): Promise<ProcessedDocument> {
  const pdfParse = (await import('pdf-parse')).default;
  const data = await pdfParse(buffer);
  const fullText = data.text;

  const govticRegex = /GOVTIC/gi;
  const govticPositions: number[] = [];
  const occurrences: GovticOccurrence[] = [];
  let match;

  while ((match = govticRegex.exec(fullText)) !== null) {
    const position = match.index;
    govticPositions.push(position);
    const context = extractContext(fullText, position);
    const discipline = classifyContext(context);

    occurrences.push({
      discipline,
      context,
      position,
    });
  }

  // Extract evolution events
  const evolutionEvents = extractEvolutionEvents(fullText, govticPositions, new Date());

  const disciplineCounts: Record<DataDiscipline, number> = {
    'Análise de Dados': 0,
    'Ciência de Dados': 0,
    'Arquitetura de Dados': 0,
    'Engenharia de Dados': 0,
  };

  for (const occ of occurrences) {
    disciplineCounts[occ.discipline]++;
  }

  return {
    id: '',
    filename,
    uploadDate: new Date(),
    fullText,
    govticCount: occurrences.length,
    occurrences,
    evolutionEvents,
    disciplineCounts,
  };
}

/**
 * Processa texto já extraído (do banco ou reprocessamento), extrai
 * ocorrências de GOVTIC e eventos evolutivos.
 */
export function processExtractedText(
  fullText: string,
  filename: string,
  uploadDate?: Date
): ProcessedDocument {
  const govticRegex = /GOVTIC/gi;
  const govticPositions: number[] = [];
  const occurrences: GovticOccurrence[] = [];
  let match;

  while ((match = govticRegex.exec(fullText)) !== null) {
    const position = match.index;
    govticPositions.push(position);
    const context = extractContext(fullText, position);
    const discipline = classifyContext(context);

    occurrences.push({
      discipline,
      context,
      position,
    });
  }

  // Extract evolution events
  const evolutionEvents = extractEvolutionEvents(fullText, govticPositions, uploadDate || new Date());

  const disciplineCounts: Record<DataDiscipline, number> = {
    'Análise de Dados': 0,
    'Ciência de Dados': 0,
    'Arquitetura de Dados': 0,
    'Engenharia de Dados': 0,
  };

  for (const occ of occurrences) {
    disciplineCounts[occ.discipline]++;
  }

  return {
    id: '',
    filename,
    uploadDate: uploadDate || new Date(),
    fullText,
    govticCount: occurrences.length,
    occurrences,
    evolutionEvents,
    disciplineCounts,
  };
}

/**
 * Valida um arquivo PDF antes do upload.
 */
export function validatePdfFile(file: File): { valid: boolean; error?: string } {
  if (file.type !== 'application/pdf') {
    return { valid: false, error: 'O arquivo deve ser um PDF' };
  }

  const maxSize = 10 * 1024 * 1024; // 10MB
  if (file.size > maxSize) {
    return { valid: false, error: 'O arquivo deve ter no máximo 10MB' };
  }

  return { valid: true };
}