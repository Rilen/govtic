/**
 * @module types
 *
 * Tipos compartilhados entre cliente e servidor.
 * Fonte centralizada — nenhuma regra de negócio aqui, apenas estruturas de dados.
 */

/* ── Disciplinas de dados ── */
export type DataDiscipline =
  | 'Análise de Dados'
  | 'Ciência de Dados'
  | 'Arquitetura de Dados'
  | 'Engenharia de Dados';

export const DISCIPLINES: DataDiscipline[] = [
  'Análise de Dados',
  'Ciência de Dados',
  'Arquitetura de Dados',
  'Engenharia de Dados',
];

/* ── Tipos de marco evolutivo ── */
export type MilestoneType =
  | 'Criação/Estruturação'
  | 'Normativo/Decreto'
  | 'Deliberação/Comitê'
  | 'Contratação/Projeto'
  | 'Entrega/Infraestrutura'
  | 'Outro';

/* ── Trilhas categóricas ── */
export type GovticTrack = 'estrutura' | 'equipe' | 'atos_contratos';

export const GOVTIC_TRACKS: GovticTrack[] = [
  'estrutura',
  'equipe',
  'atos_contratos',
];

export const GOVTIC_TRACK_LABELS: Record<GovticTrack, string> = {
  estrutura: 'Estrutura Organizacional',
  equipe: 'Equipe & Nomeações',
  atos_contratos: 'Atos, Contratos & Decretos',
};

/* ── Entidades organizacionais reconhecidas ── */
export type GovticEntity = string;

/* ── Nomeação estruturada (equipe) ── */
export type NomeacaoAcao = 'Nomeação' | 'Designação' | 'Exoneração' | 'Dispensa';

export interface NomeacaoEstruturada {
  nome: string;
  matriculaCpf?: string;
  cargoFuncao: string;
  simbologia?: string;
  unidadeSigla?: string;
  unidadeNome?: string;
  acao: NomeacaoAcao;
  atoNormativo: string;
  dataPublicacao?: string;
}

/* ── Unidade do organograma ── */
export interface GovticOrgUnit {
  id: string;
  sigla: string;
  nome: string;
  nivel: 1 | 2 | 3 | 4 | 5;
  parentId?: string;
  cor: string;
}

/* ── Ocorrência de GOVTIC no texto ── */
export interface GovticOccurrence {
  discipline: DataDiscipline;
  context: string;
  position: number;
}

/* ── Evento evolutivo ── */
export interface EvolutionEvent {
  id: string;
  documentId: string;
  documentFilename: string;
  referenceDate: string;
  extractedDateText: string;
  milestoneType: MilestoneType;
  entities: GovticEntity[];
  summary: string;
  discipline: DataDiscipline;
  context: string;
  position: number;
  mentionCount: number;
  track: GovticTrack;
  nomeacoes?: NomeacaoEstruturada[];
}

/* ── Documento processado ── */
export interface ProcessedDocument {
  id: string;
  filename: string;
  uploadDate: Date;
  fullText: string;
  govticCount: number;
  occurrences: GovticOccurrence[];
  disciplineCounts: Record<DataDiscipline, number>;
  evolutionEvents: EvolutionEvent[];
}

/* ── Estatísticas do dashboard ── */
export interface DashboardStats {
  totalDocuments: number;
  totalGovticMentions: number;
  disciplineDistribution: Record<DataDiscipline, number>;
}

/* ── Respostas da API ── */
export interface TimelineResponse {
  events: EvolutionEvent[];
  mermaidDiagram: string;
}

export interface UploadResponse {
  success: boolean;
  document?: ProcessedDocument;
  error?: string;
}

export interface UploadRequest {
  fileName: string;
  fileSize: number;
  totalPages: number;
  extractedText: string;
}

export interface DocumentsResponse {
  documents: ProcessedDocument[];
  stats: DashboardStats;
}

/* ── Resultado de busca ── */
export type SearchResultType = 'event' | 'document' | 'occurrence';

export interface SearchResult {
  type: SearchResultType;
  id: string;
  documentId: string;
  documentFilename: string;
  referenceDate: string | null;
  snippet: string;
  highlightedSnippet: string;
  milestoneType: string | null;
  entities: string[];
  discipline: DataDiscipline | null;
  context: string | null;
  position: number | null;
  uploadDate: string | null;
}

export interface DateRange {
  start: string | null;
  end: string | null;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
  dateRange: DateRange;
}
