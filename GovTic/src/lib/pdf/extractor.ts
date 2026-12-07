/**
 * @module lib/pdf/extractor
 *
 * Única fonte de extração e processamento de texto de PDFs.
 *
 * Lado cliente: extração de texto via pdf.js com ordenação espacial de colunas.
 * Lado servidor: processamento de texto já extraído (classificação, eventos,
 * nomeações) — não faz parse de PDF.
 *
 * Regras:
 * - O servidor NÃO chama pdf-parse. Recebe extractedText já pronto do cliente.
 * - Todas as funções de classificação estão aqui ou em @/lib/domain.
 */

import type {
  DataDiscipline,
  EvolutionEvent,
  GovticEntity,
  GovticOccurrence,
  MilestoneType,
  NomeacaoAcao,
  NomeacaoEstruturada,
  ProcessedDocument,
} from '@/types';
import {
  DISCIPLINE_KEYWORDS,
  DATE_PATTERNS,
  GOVTIC_ENTITIES,
  MILESTONE_PATTERNS,
  MONTH_MAP,
} from '@/lib/domain';
import { classifyTrack } from '@/lib/domain/classification';

/* ══════════════════════════════════════════════════════════════════
   LADO SERVIDOR — processamento de texto já extraído
   ══════════════════════════════════════════════════════════════════ */

/** Classifica o contexto de uma ocorrência GOVTIC em uma das 4 disciplinas. */
function classifyContext(context: string): DataDiscipline {
  const lowerContext = context.toLowerCase();
  let bestMatch: DataDiscipline = 'Análise de Dados';
  let maxScore = 0;

  for (const discipline of Object.keys(DISCIPLINE_KEYWORDS) as DataDiscipline[]) {
    let score = 0;
    for (const keyword of DISCIPLINE_KEYWORDS[discipline]) {
      const regex = new RegExp(`\\b${keyword.replace(/\s+/g, '\\s+')}\\b`, 'gi');
      const matches = lowerContext.match(regex);
      if (matches) score += matches.length;
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = discipline;
    }
  }

  return bestMatch;
}

/** Classifica o tipo de marco evolutivo com base nos padrões de regex. */
function classifyMilestoneType(context: string): MilestoneType {
  const lowerContext = context.toLowerCase();
  let bestMatch: MilestoneType = 'Outro';
  let maxScore = 0;

  for (const [type, patterns] of Object.entries(MILESTONE_PATTERNS)) {
    let score = 0;
    for (const pattern of patterns) {
      const matches = lowerContext.match(pattern);
      if (matches) score += matches.length;
    }
    if (score > maxScore) {
      maxScore = score;
      bestMatch = type as MilestoneType;
    }
  }

  return bestMatch;
}

/** Extrai entidades organizacionais mencionadas no texto. */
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

/** Extrai datas de um texto usando múltiplos padrões de regex. */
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
        const day = match[1].padStart(2, '0');
        const month = match[2].padStart(2, '0');
        const year = match[3];
        normalizedDate = `${year}-${month}-${day}`;
      } else if (match.length === 3 && match[1] && match[2]) {
        const month = match[1].padStart(2, '0');
        const year = match[2];
        normalizedDate = `${year}-${month}`;
      } else if (match.length === 2 && match[1]) {
        if (MONTH_MAP[match[1].toLowerCase()]) {
          const month = MONTH_MAP[match[1].toLowerCase()];
          const year = match[2];
          normalizedDate = `${year}-${month}`;
        } else {
          normalizedDate = match[1];
        }
      }

      if (normalizedDate) {
        results.push({ date: normalizedDate, originalText, position });
      }
    }
  }

  const unique = results.filter((item, index, self) =>
    index === self.findIndex((t) => t.position === item.position)
  );

  return unique.sort((a, b) => a.position - b.position);
}

/** Extrai contexto ao redor de uma posição no texto. */
function extractContext(text: string, position: number, windowSize = 300): string {
  const start = Math.max(0, position - windowSize);
  const end = Math.min(text.length, position + windowSize);
  return text.slice(start, end).trim();
}

/** Gera um resumo curto a partir de um contexto de texto. */
function generateSummary(context: string): string {
  const sentences = context.split(/[.!?]+/).filter((s) => s.trim().length > 10);
  let summary = sentences[0]?.trim() || 'Evento identificado';

  if (summary.length > 150) {
    summary = summary.slice(0, 147) + '...';
  }

  return summary;
}

/** Calcula similaridade de Jaccard entre duas strings. */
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

/** Remove eventos duplicados (mesma data, tipo e resumo similar). */
function deduplicateEvents(events: EvolutionEvent[]): EvolutionEvent[] {
  if (events.length === 0) return events;

  const unique: EvolutionEvent[] = [events[0]];

  for (let i = 1; i < events.length; i++) {
    const event = events[i];
    const isDuplicate = unique.some((existing) =>
      existing.referenceDate === event.referenceDate &&
      existing.milestoneType === event.milestoneType &&
      similarity(existing.summary, event.summary) > 0.9
    );

    if (!isDuplicate) {
      unique.push(event);
    }
  }

  return unique.slice(0, 50);
}

/* ── Linhas de ruído para nomeações ── */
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

/** Detecta a ação de nomeação/designação/exoneração/dispensa a partir de cabeçalhos de seção. */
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

/** Mapeia a lotação/cargo/sigla para uma unidade do organograma GOVTIC. */
function mapearUnidadeSigla(cargoFuncao: string, lotaçao?: string): string | undefined {
  const texto = `${cargoFuncao} ${lotaçao || ''}`.toLowerCase();

  if (texto.includes('niser') || texto.includes('infraestrutura de servidores'))
    return 'NUISER';
  if (texto.includes('nustec') || texto.includes('suporte técnico')) return 'NUSTEC';
  if (texto.includes('nurlsi') || texto.includes('rede física')) return 'NURLSI';
  if (texto.includes('nudesa') || texto.includes('desenvolvimento de sistemas'))
    return 'NUDESA';

  if (texto.includes('gessinf') || texto.includes('infraestrutura, suporte'))
    return 'GESSINF';
  if (texto.includes('gegenf') || texto.includes('governança e tecnologia financeira'))
    return 'GEGTFI';
  if (texto.includes('gestec') || texto.includes('sistemas e soluções'))
    return 'GESTEC';
  if (texto.includes('getae') || texto.includes('educação')) return 'GETAE';
  if (texto.includes('gesdsa') || texto.includes('saúde')) return 'GESDSA';

  if (texto.includes('coordi') || texto.includes('transformação digital'))
    return 'COORDI';
  if (texto.includes('coorti') || texto.includes('inovação digital'))
    return 'COORTI';

  if (texto.includes('susti') || texto.includes('soluções de tecnologia'))
    return 'SUSTI';
  if (texto.includes('suprodi') || texto.includes('processos digitais'))
    return 'SUPRODI';

  if (texto.includes('gabinete') || texto.includes('gab ')) return 'GAB';
  if (texto.includes('subsecretaria')) return 'SUBGOVTIC';
  if (texto.includes('cgti') || texto.includes('comitê gestor')) return 'CGTI';

  if (texto.includes('govtic')) return 'GOVTIC';

  return undefined;
}

/**
 * Extrai nomeações/designações/exonerações/dispensas estruturadas de um contexto.
 * Suporta formato tabular com pipe: NOME|MATRÍCULA/CPF|CARGO|SIMBOLOGIA|LOTAÇÃO
 * e texto corrido de portaria.
 */
export function extractNomeacoes(
  context: string,
  atoNormativo: string,
  dataPublicacao?: string,
): NomeacaoEstruturada[] {
  const resultados: NomeacaoEstruturada[] = [];
  const acaoSecao = detectarAcaoSecao(context);

  // --- Formato tabular com pipe ---
  const linhas = context.split(/\n/);
  for (const linhaOriginal of linhas) {
    const linha = linhaOriginal.trim();
    if (!linha.includes('|')) continue;
    if (isLinhaRuido(linha)) continue;

    const celulas = linha.split('|').map((c) => c.trim()).filter(Boolean);
    if (celulas.length < 3) continue;

    const nome = celulas[0];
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
 * Processa texto já extraído (do cliente via pdf.js) e retorna
 * ocorrências, eventos evolutivos e contagens de disciplina.
 * Não faz parse de PDF — apenas processa texto.
 */
export function processExtractedText(
  fullText: string,
  filename: string,
  uploadDate?: Date,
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

  const evolutionEvents = extractEvolutionEvents(fullText, govticPositions, filename, uploadDate || new Date());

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

/** Extrai eventos evolutivos de um texto contendo ocorrências de GOVTIC. */
function extractEvolutionEvents(
  fullText: string,
  govticPositions: number[],
  fileName: string,
  uploadDate?: Date,
): EvolutionEvent[] {
  if (govticPositions.length === 0) return [];

  const dates = extractDates(fullText);
  const uploadDateStr = uploadDate
    ? uploadDate.toISOString().split('T')[0]
    : new Date().toISOString().split('T')[0];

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
    const blockText = fullText.slice(
      Math.max(0, block.start),
      Math.min(fullText.length, block.end)
    );

    const discipline = classifyContext(blockText);
    const milestoneType = classifyMilestoneType(blockText);
    const entities = extractEntities(blockText);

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

    const summary = generateSummary(blockText);

    events.push({
      id: '',
      documentId: '',
      documentFilename: fileName,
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

  return deduplicateEvents(events);
}

/* ══════════════════════════════════════════════════════════════════
   LADO CLIENTE — extração de PDF via pdf.js
   ══════════════════════════════════════════════════════════════════ */

const GOVTIC_REGEX_CLIENT = /GOVTIC/gi;

/** Carrega pdf.js dinamicamente para evitar problemas de worker. */
async function loadPdfJs() {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  return pdfjsLib;
}

/** Normaliza espaços em branco. */
function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Remove cabeçalho/rodapé repetitivo do Jornal Oficial. */
function removePageHeaderFooter(text: string): string {
  return text.replace(
    /Ed\.\s*n\.º\s*\d+[^\n]*Jornal Oficial[^\n]*[\n\r]+/gi,
    ''
  );
}

/** Junta janelas de contexto sobrepostas ou próximas. */
function mergeWindows(
  windows: Array<{ start: number; end: number }>,
  gapThreshold = 600,
): Array<{ start: number; end: number }> {
  if (windows.length === 0) return [];
  windows.sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [{ ...windows[0] }];
  for (let i = 1; i < windows.length; i++) {
    const last = merged[merged.length - 1];
    if (windows[i].start - last.end <= gapThreshold) {
      last.end = Math.max(last.end, windows[i].end);
    } else {
      merged.push({ ...windows[i] });
    }
  }
  return merged;
}

/** Extrai janelas de contexto ao redor de cada ocorrência de "GOVTIC". */
function extractGovticWindows(text: string, windowSize = 300): string {
  const cleanedText = removePageHeaderFooter(text);
  const govticRegex = /GOVTIC/gi;
  const windows: Array<{ start: number; end: number }> = [];
  let match;

  while ((match = govticRegex.exec(cleanedText)) !== null) {
    const start = Math.max(0, match.index - windowSize);
    const end = Math.min(cleanedText.length, match.index + windowSize);
    windows.push({ start, end });
  }

  if (windows.length === 0) return '';

  const merged = mergeWindows(windows, 600);

  const blocks: string[] = [];
  for (const { start, end } of merged) {
    let block = cleanedText.slice(start, end).trim();
    const spaceBefore = block.lastIndexOf(' ', Math.min(50, block.length));
    if (spaceBefore > 0 && spaceBefore < block.length - 10) {
      block = block.slice(spaceBefore + 1);
    }
    const spaceAfter = block.indexOf(' ', Math.max(block.length - 50, 0));
    if (spaceAfter > 0) {
      block = block.slice(0, spaceAfter);
    }
    blocks.push(block);
  }

  return blocks.join('\n\n---\n\n');
}

/** Interface para um item de texto extraído pelo pdf.js com coordenadas. */
interface TextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Ordena itens de texto por posição espacial, detectando layout de 2 colunas. */
function sortTextItemsByPosition(items: TextItem[], pageWidth: number): string {
  const rows: TextItem[][] = [];
  const rowTolerance = 3;

  for (const item of items) {
    let placed = false;
    for (const row of rows) {
      const rowY = row[0].y;
      if (Math.abs(item.y - rowY) <= rowTolerance) {
        row.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) {
      rows.push([item]);
    }
  }

  rows.sort((a, b) => a[0].y - b[0].y);

  const midX = pageWidth * 0.48;
  const leftColItems: TextItem[] = [];
  const rightColItems: TextItem[] = [];
  const fullWidthItems: TextItem[] = [];

  for (const row of rows) {
    const rowItems = [...row].sort((a, b) => a.x - b.x);
    const leftItems = rowItems.filter((it) => it.x < midX);
    const rightItems = rowItems.filter((it) => it.x >= midX);

    if (leftItems.length > 0 && rightItems.length > 0) {
      leftColItems.push(...leftItems);
      rightColItems.push(...rightItems);
    } else {
      fullWidthItems.push(...rowItems);
    }
  }

  const isTwoColumns =
    leftColItems.length > 0 &&
    rightColItems.length > 0 &&
    leftColItems.length > fullWidthItems.length * 0.5;

  let orderedItems: TextItem[] = [];

  if (isTwoColumns) {
    orderedItems = [
      ...leftColItems.sort((a, b) => a.y - b.y || a.x - b.x),
      ...rightColItems.sort((a, b) => a.y - b.y || a.x - b.x),
    ];
  } else {
    orderedItems = fullWidthItems.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  return orderedItems.map((it) => it.str).join(' ');
}

/** Junta palavras divididas por hífen no fim de linha. */
function deshifenizar(text: string): string {
  return text.replace(/-\s+/g, '');
}

/**
 * Extrai texto de um PDF usando pdf.js no navegador, com ordenação espacial
 * consciente de colunas e detecção de ocorrências de GOVTIC.
 * Apenas client-side.
 */
export async function extractTextFromPdf(
  file: File,
  onProgress?: (progress: { page: number; total: number; govticCount: number }) => void,
): Promise<{
  fullText: string;
  govticCount: number;
  govticWindows: string;
}> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const totalPages = pdf.numPages;

  let fullText = '';
  let govticCount = 0;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const pageWidth = viewport.width;
    const textContent = await page.getTextContent();
    const items = textContent.items as unknown as TextItem[];

    const pageText = sortTextItemsByPosition(items, pageWidth);

    if (pageText.trim()) {
      fullText += pageText + '\n';

      const regex = new RegExp(GOVTIC_REGEX_CLIENT);
      while (regex.exec(pageText) !== null) {
        govticCount++;
        if (onProgress) {
          onProgress({ page: pageNum, total: totalPages, govticCount });
        }
      }
    }
  }

  const normalizedText = normalizeWhitespace(fullText);
  const deshifenizedText = deshifenizar(normalizedText);
  const govticWindows = extractGovticWindows(fullText);

  return {
    fullText: deshifenizedText,
    govticCount,
    govticWindows,
  };
}
