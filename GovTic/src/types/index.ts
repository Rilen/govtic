export type DataDiscipline = 
  | 'Análise de Dados' 
  | 'Ciência de Dados' 
  | 'Arquitetura de Dados' 
  | 'Engenharia de Dados';

export type MilestoneType = 
  | 'Criação/Estruturação' 
  | 'Normativo/Decreto' 
  | 'Deliberação/Comitê' 
  | 'Contratação/Projeto' 
  | 'Entrega/Infraestrutura' 
  | 'Outro';

export const GOVTIC_ENTITIES = [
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
] as const;

export type GovticEntity = typeof GOVTIC_ENTITIES[number];

export interface GovticOccurrence {
  discipline: DataDiscipline;
  context: string;
  position: number;
}

export interface EvolutionEvent {
  id: string;
  documentId: string;
  documentFilename: string;
  referenceDate: string; // ISO date string or partial date like "2024-03" or "2024"
  extractedDateText: string; // Original text where date was found
  milestoneType: MilestoneType;
  entities: GovticEntity[];
  summary: string;
  discipline: DataDiscipline;
  context: string;
  position: number;
  mentionCount: number; // Número de menções a GOVTIC neste bloco/tabela
}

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

export interface DashboardStats {
  totalDocuments: number;
  totalGovticMentions: number;
  disciplineDistribution: Record<DataDiscipline, number>;
}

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