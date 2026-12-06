import pdfParse from 'pdf-parse';
import type { GovticOccurrence, DataDiscipline, ProcessedDocument, EvolutionEvent, GovticEntity, MilestoneType } from '@/types';

const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

const DISCIPLINE_KEYWORDS: Record<DataDiscipline, string[]> = {
  'Análise de Dados': [
    'análise de dados', 'analise de dados', 'data analysis', 'analítica', 'analytics',
    'business intelligence', 'bi', 'relatórios', 'dashboards', 'kpi', 'métricas',
    'visualização', 'visualizacao', 'exploratória', 'exploratoria', 'descritiva',
    'diagnóstica', 'diagnostica', 'prescritiva', 'preditiva', 'estatística',
    'estatistica', 'correlação', 'correlacao', 'regressão', 'regressao', 'agregação',
    'agregacao', 'sumarização', 'sumarizacao', 'olap', 'etl', 'data warehouse',
  ],
  'Ciência de Dados': [
    'ciência de dados', 'ciencia de dados', 'data science', 'machine learning',
    'ml', 'aprendizado de máquina', 'aprendizado de maquina', 'deep learning',
    'redes neurais', 'redes neurais', 'modelagem', 'modelo preditivo', 'treinamento',
    'validação', 'validacao', 'feature engineering', 'engenharia de features',
    'algoritmos', 'classificação', 'classificacao', 'regressão', 'regressao',
    'clustering', 'agrupamento', 'pca', 'redução de dimensionalidade',
    'reducao de dimensionalidade', 'nlp', 'processamento de linguagem natural',
    'computer vision', 'visão computacional', 'visao computacional', 'tensorflow',
    'pytorch', 'scikit-learn', 'keras', 'xgboost', 'lightgbm', 'catboost',
    'experimentação', 'experimentacao', 'a/b test', 'ab test', 'hiperparâmetros',
    'hiperparametros', 'overfitting', 'underfitting', 'cross-validation',
    'cross validation', 'validação cruzada', 'validacao cruzada',
  ],
  'Arquitetura de Dados': [
    'arquitetura de dados', 'data architecture', 'data mesh', 'data fabric',
    'data lake', 'data warehouse', 'data lakehouse', 'lakehouse', 'modelagem de dados',
    'modelagem dimensional', 'modelagem entidade relacionamento', 'mer', 'normalização',
    'normalizacao', 'desnormalização', 'desnormalizacao', 'star schema', 'snowflake schema',
    'governança de dados', 'governanca de dados', 'data governance', 'qualidade de dados',
    'data quality', 'master data management', 'mdm', 'metadados', 'metadata',
    'catálogo de dados', 'catalogo de dados', 'data catalog', 'linhagem de dados',
    'data lineage', 'dicionário de dados', 'dicionario de dados', 'data dictionary',
    'políticas de dados', 'politicas de dados', 'data policies', 'compliance',
    'lgpd', 'gdpr', 'privacidade', 'segurança de dados', 'seguranca de dados',
    'arquitetura corporativa', 'enterprise architecture', 'domain driven design',
    'ddd', 'bounded context', 'event sourcing', 'cqrs', 'microserviços',
    'microservicos', 'data contracts', 'contratos de dados',
  ],
  'Engenharia de Dados': [
    'engenharia de dados', 'data engineering', 'pipeline', 'pipelines', 'etl',
    'elt', 'extract transform load', 'extract load transform', 'airflow', 'dag',
    'orchestration', 'orquestração', 'orquestracao', 'spark', 'hadoop', 'kafka',
    'streaming', 'batch processing', 'processamento em lote', 'processamento em tempo real',
    'real time processing', 'flink', 'beam', 'dataflow', 'databricks', 'snowflake',
    'bigquery', 'redshift', 'athena', 'glue', 'dbt', 'data build tool',
    'transformação', 'transformacao', 'transform', 'model', 'models', 'seeds',
    'snapshots', 'tests', 'documentation', 'versionamento', 'versionamento de dados',
    'data versioning', 'delta lake', 'iceberg', 'hudi', 'parquet', 'avro', 'orc',
    'particionamento', 'particionamento', 'bucketing', 'clustering', 'indexação',
    'indexacao', 'otimização de queries', 'otimizacao de queries', 'query optimization',
    'performance tuning', 'data ops', 'dataops', 'ci/cd', 'cicd', 'deploy',
    'containerização', 'containerizacao', 'docker', 'kubernetes', 'k8s',
    'infrastructure as code', 'iac', 'terraform', 'ansible',
  ],
};

const GOVTIC_ENTITIES: GovticEntity[] = [
  'GOVTIC',
  'GovTIC',
  'SUSTI',
  'SUPRODI',
  'COORDI',
  'COORTI',
  'GESSINF',
  'GEGTFI',
  'GESTEC',
  'GETAE',
  'GESDSA',
  'NUISER',
  'NUSTEC',
  'NURLSI',
  'NUDESA',
  'GEIAPA',
  'GEAFC',
  'CMSIC',
  'CSIRT',
  'PDTI',
  'PDTIC',
  'CGTI',
  'Secretaria de Governança e Transformação Digital',
];

const MILESTONE_PATTERNS: Record<MilestoneType, RegExp[]> = {
  'Criação/Estruturação': [
    /\b(criação|criacao|estruturação|estruturacao|instituição|instituicao|fundação|fundacao|constituição|constituicao|implantação|implantacao|início|inicio)\b/gi,
    /\b(organograma|estrutura organizacional|quadro de pessoal|unidades organizacionais)\b/gi,
  ],
  'Normativo/Decreto': [
    /\b(decreto|portaria|resolução|resolucao|instrução normativa|instrucao normativa|ato normativo|normativo|lei|regulamento)\b/gi,
    /\b(publicação|publicacao|diário oficial|diario oficial|dou)\b/gi,
  ],
  'Deliberação/Comitê': [
    /\b(deliberação|deliberacao|ata|reunião|reuniao|sessão|sessao|votação|votacao|aprovação|aprovacao)\b/gi,
    /\b(comitê|comite|conselho|comissão|comissao|cgti|governança|governanca)\b/gi,
  ],
  'Contratação/Projeto': [
    /\b(contratação|contratacao|contrato|termo de referência|termo de referencia|edital|licitação|licitacao|pregão|pregao)\b/gi,
    /\b(projeto|iniciativa|programa|plano de trabalho|cronograma|entrega|marco)\b/gi,
  ],
  'Entrega/Infraestrutura': [
    /\b(entrega|implantação|implantacao|deploy|produção|producao|go-live|go live|inauguração|inauguracao)\b/gi,
    /\b(infraestrutura|infra|plataforma|sistema|ferramenta|ambiente|datacenter|data center|cloud|nuvem)\b/gi,
  ],
  'Outro': [],
};

const DATE_PATTERNS = [
  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  /(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/g,
  // MM/YYYY or MM-YYYY
  /(\d{1,2})[\/\-\.](\d{4})/g,
  // YYYY
  /\b(20\d{2})\b/g,
  // Portuguese month names
  /\b(\d{1,2})\s+de\s+(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
  /\b(janeiro|fevereiro|março|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(20\d{2})\b/gi,
];

const MONTH_MAP: Record<string, string> = {
  'janeiro': '01', 'fevereiro': '02', 'março': '03', 'marco': '03',
  'abril': '04', 'maio': '05', 'junho': '06', 'julho': '07',
  'agosto': '08', 'setembro': '09', 'outubro': '10', 'novembro': '11', 'dezembro': '12',
};

function classifyContext(context: string): DataDiscipline {
  const lowerContext = context.toLowerCase();
  let bestMatch: DataDiscipline = 'Análise de Dados';
  let maxScore = 0;

  for (const discipline of DISCIPLINES) {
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

function extractContext(text: string, position: number, windowSize = 300): string {
  const start = Math.max(0, position - windowSize);
  const end = Math.min(text.length, position + windowSize);
  return text.slice(start, end).trim();
}

function extractEvolutionEvents(fullText: string, govticPositions: number[], uploadDate?: Date): EvolutionEvent[] {
  if (govticPositions.length === 0) return [];
  
  const dates = extractDates(fullText);
  const uploadDateStr = uploadDate ? uploadDate.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
  
  // Agrupar posições próximas em blocos (gap <= 600 chars)
  const blocks: Array<{ start: number; end: number; positions: number[] }> = [];
  govticPositions.sort((a, b) => a - b);
  
  let currentBlock = { start: Math.max(0, govticPositions[0] - 300), end: govticPositions[0] + 300, positions: [govticPositions[0]] };
  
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
    });
  }
  
  // Deduplicar eventos muito similares
  return deduplicateEvents(events);
}

function generateSummary(context: string): string {
  const sentences = context.split(/[.!?]+/).filter(s => s.trim().length > 10);
  let summary = sentences[0]?.trim() || 'Evento identificado';
  
  // Truncate if too long
  if (summary.length > 150) {
    summary = summary.slice(0, 147) + '...';
  }
  
  return summary;
}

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

function normalizeWhitespace(text: string): string {
  return text
    .replace(/\r\n/g, ' ')
    .replace(/\n/g, ' ')
    .replace(/\t/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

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

export async function processPdf(buffer: Buffer, filename: string): Promise<ProcessedDocument> {
  const data = await pdfParse(buffer);
  const fullText = normalizeWhitespace(data.text);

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

export function processExtractedText(fullText: string, filename: string, uploadDate?: Date): ProcessedDocument {
  const normalizedText = normalizeWhitespace(fullText);
  const govticRegex = /GOVTIC/gi;
  const govticPositions: number[] = [];
  const occurrences: GovticOccurrence[] = [];
  let match;

  while ((match = govticRegex.exec(normalizedText)) !== null) {
    const position = match.index;
    govticPositions.push(position);
    const context = extractContext(normalizedText, position);
    const discipline = classifyContext(context);
    
    occurrences.push({
      discipline,
      context,
      position,
    });
  }

  // Extract evolution events
  const evolutionEvents = extractEvolutionEvents(normalizedText, govticPositions, uploadDate || new Date());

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
    fullText: normalizedText,
    govticCount: occurrences.length,
    occurrences,
    evolutionEvents,
    disciplineCounts,
  };
}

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