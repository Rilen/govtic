import type {
  DataDiscipline,
  GovticEntity,
  MilestoneType,
} from '@/lib/domain';

export type { DataDiscipline, GovticEntity, MilestoneType };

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