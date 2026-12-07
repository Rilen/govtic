/**
 * @module lib/db/repositories/eventRepository
 *
 * Acesso a dados da tabela `evolution_events` apenas.
 * Sem classificação, sem Mermaid, sem lógica de negócio.
 */

import { sql } from '../client';
import type { DataDiscipline, EvolutionEvent, GovticTrack, MilestoneType } from '@/types';

/** Insere múltiplos eventos de um documento (dentro de transação do caller). */
export async function insertEvents(
  documentId: string,
  events: Array<{
    documentFilename: string;
    referenceDate: string;
    extractedDateText: string;
    milestoneType: string;
    entities: string[];
    summary: string;
    discipline: DataDiscipline;
    context: string;
    position: number;
    mentionCount: number;
    track: GovticTrack;
  }>,
): Promise<void> {
  for (const event of events) {
    await sql`
      INSERT INTO evolution_events (
        document_id, document_filename, reference_date, extracted_date_text,
        milestone_type, entities, summary, discipline, context, position, mention_count, track
      )
      VALUES (
        ${documentId}, ${event.documentFilename}, ${event.referenceDate}, ${event.extractedDateText},
        ${event.milestoneType}, ${JSON.stringify(event.entities)}, ${event.summary},
        ${event.discipline}, ${event.context}, ${event.position}, ${event.mentionCount}, ${event.track}
      )
    `;
  }
}

/** Lista todos os eventos ordenados por data. */
export async function listEvents(): Promise<EvolutionEvent[]> {
  const rows = await sql`
    SELECT e.id, e.document_id, e.document_filename, e.reference_date, e.extracted_date_text,
           e.milestone_type, e.entities, e.summary, e.discipline, e.context, e.position, e.mention_count, e.track
    FROM evolution_events e
    INNER JOIN documents d ON d.id = e.document_id
    ORDER BY e.reference_date ASC, e.document_id, e.position
  `;
  return rows.map((r) => ({
    id: r.id,
    documentId: r.document_id,
    documentFilename: r.document_filename,
    referenceDate: r.reference_date,
    extractedDateText: r.extracted_date_text,
    milestoneType: r.milestone_type as MilestoneType,
    entities: r.entities as string[],
    summary: r.summary,
    discipline: r.discipline as DataDiscipline,
    context: r.context,
    position: r.position,
    mentionCount: r.mention_count,
    track: r.track as GovticTrack,
  }));
}

/** Deleta eventos de um documento. */
export async function deleteEventsForDocument(documentId: string): Promise<void> {
  await sql`DELETE FROM evolution_events WHERE document_id = ${documentId}`;
}

/** Conta eventos por track (para diagnóstico). */
export async function countEventsByTrack(): Promise<Record<GovticTrack, number>> {
  const rows = await sql`
    SELECT track, COUNT(*) as cnt FROM evolution_events GROUP BY track
  `;
  const result: Record<GovticTrack, number> = { estrutura: 0, equipe: 0, atos_contratos: 0 };
  for (const r of rows) {
    result[r.track as GovticTrack] = Number(r.cnt);
  }
  return result;
}
