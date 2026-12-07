/**
 * @module lib/services/timelineService
 *
 * Regras de negócio para a linha do tempo: listagem de eventos e geração
 * do diagrama Mermaid. Orquestra repositories; não chama `sql` diretamente.
 */

import { listEvents } from '@/lib/db/repositories/eventRepository';
import { initSchema } from '@/lib/db/repositories/documentRepository';
import { generateMermaidDiagram } from '@/lib/mermaid-builder';
import type { TimelineResponse } from '@/types';

/** Retorna eventos e o diagrama Mermaid correspondente. */
export async function getTimelineData(): Promise<TimelineResponse> {
  await initSchema();
  const events = await listEvents();
  const mermaidDiagram = generateMermaidDiagram(events);
  return { events, mermaidDiagram };
}
