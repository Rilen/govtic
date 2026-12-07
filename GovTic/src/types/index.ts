import type {
  DataDiscipline,
  GovticEntity,
  MilestoneType,
  GovticTrack,
  NomeacaoEstruturada,
  NomeacaoAcao,
} from '@/lib/domain';

export type { DataDiscipline, GovticEntity, MilestoneType, NomeacaoEstruturada, NomeacaoAcao };

export interface GovticOccurrence {
  discipline: DataDiscipline;
  context: string;
  position: number;
}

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

export type { GovticTrack, GOVTIC_TRACKS, GOVTIC_TRACK_LABELS } from '@/lib/domain';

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