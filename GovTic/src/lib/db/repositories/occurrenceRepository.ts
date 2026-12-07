/**
 * @module lib/db/repositories/occurrenceRepository
 *
 * Acesso a dados da tabela `govtic_occurrences` apenas.
 * Sem classificação, sem lógica de negócio.
 */

import { sql } from '../client';
import type { DataDiscipline, GovticOccurrence } from '@/types';

/** Insere múltiplas ocorrências de um documento. */
export async function insertOccurrences(
  documentId: string,
  occurrences: Array<{ discipline: DataDiscipline; context: string; position: number }>,
): Promise<void> {
  for (const occ of occurrences) {
    await sql`
      INSERT INTO govtic_occurrences (document_id, discipline, context, position)
      VALUES (${documentId}, ${occ.discipline}, ${occ.context}, ${occ.position})
    `;
  }
}

/** Lista todas as ocorrências ordenadas por documento e posição. */
export async function listOccurrences(): Promise<GovticOccurrence[] & { document_id: string }[]> {
  const rows = await sql`
    SELECT document_id, discipline, context, position
    FROM govtic_occurrences
    ORDER BY document_id, position
  `;
  return rows as GovticOccurrence[] & { document_id: string }[];
}

/** Deleta ocorrências de um documento. */
export async function deleteOccurrencesForDocument(documentId: string): Promise<void> {
  await sql`DELETE FROM govtic_occurrences WHERE document_id = ${documentId}`;
}
