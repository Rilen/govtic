/**
 * @module lib/services/documentService
 *
 * Regras de negócio para documentos: upload (processamento de texto extraído),
 * listagem, exclusão, estatísticas e reprocessamento.
 * Orquestra repositories; não chama `sql` diretamente.
 */

import {
  initSchema,
  insertDocument,
  listDocuments,
  deleteDocument,
  getStats,
  documentExists,
  getDocumentWithFullText,
} from '@/lib/db/repositories/documentRepository';
import {
  insertEvents,
  deleteEventsForDocument,
  listEvents,
} from '@/lib/db/repositories/eventRepository';
import {
  insertOccurrences,
  deleteOccurrencesForDocument,
  listOccurrences,
} from '@/lib/db/repositories/occurrenceRepository';
import { processExtractedText } from '@/lib/pdf/extractor';
import type { ProcessedDocument } from '@/types';

/** Inicializa o esquema (chamado no início de cada requisição de escrita). */
export async function ensureSchema(): Promise<void> {
  await initSchema();
}

/** Processa texto extraído no cliente e salva no banco. */
export async function processAndSaveDocument(
  fileName: string,
  extractedText: string,
): Promise<ProcessedDocument> {
  await ensureSchema();

  const processed = processExtractedText(extractedText, fileName);

  const documentId = await insertDocument({
    filename: fileName,
    uploadDate: new Date(),
    fullText: processed.fullText,
    govticCount: processed.govticCount,
    disciplineCounts: processed.disciplineCounts,
  });

  // Insere ocorrências e eventos
  if (processed.occurrences.length > 0) {
    await insertOccurrences(documentId, processed.occurrences);
  }
  if (processed.evolutionEvents.length > 0) {
    await insertEvents(documentId, processed.evolutionEvents);
  }

  return {
    id: documentId,
    filename: processed.filename,
    uploadDate: processed.uploadDate,
    fullText: processed.fullText,
    govticCount: processed.govticCount,
    occurrences: processed.occurrences,
    disciplineCounts: processed.disciplineCounts,
    evolutionEvents: processed.evolutionEvents,
  };
}

/** Lista todos os documentos com metadados (sem full_text). */
export async function getDocuments(): Promise<ProcessedDocument[]> {
  await ensureSchema();
  const docs = await listDocuments();

  const occurrences = await listOccurrences();
  const events = await listEvents();

  const occByDoc = new Map<string, (typeof occurrences)[number][]>();
  for (const occ of occurrences) {
    if (!occByDoc.has(occ.document_id)) occByDoc.set(occ.document_id, []);
    occByDoc.get(occ.document_id)!.push(occ);
  }

  const eventsByDoc = new Map<string, (typeof events)[number][]>();
  for (const ev of events) {
    if (!eventsByDoc.has(ev.documentId)) eventsByDoc.set(ev.documentId, []);
    eventsByDoc.get(ev.documentId)!.push(ev);
  }

  return docs.map((doc) => ({
    id: doc.id,
    filename: doc.filename,
    uploadDate: doc.upload_date,
    fullText: '',
    govticCount: doc.govtic_count,
    occurrences: occByDoc.get(doc.id) || [],
    evolutionEvents: eventsByDoc.get(doc.id) || [],
    disciplineCounts: doc.discipline_counts,
  }));
}

/** Deleta um documento e seus dados associados. */
export async function removeDocument(documentId: string): Promise<boolean> {
  await ensureSchema();
  const exists = await documentExists(documentId);
  if (!exists) return false;

  await deleteOccurrencesForDocument(documentId);
  await deleteEventsForDocument(documentId);
  return deleteDocument(documentId);
}

/** Estatísticas do dashboard. */
export async function getDashboardStats() {
  await ensureSchema();
  return getStats();
}

/** Reprocessa todos os documentos (delete + re-insert em ordem segura). */
export async function reprocessAllDocuments(): Promise<{
  processed: number;
  events: number;
}> {
  await ensureSchema();

  const docs = await listDocuments();
  let totalEvents = 0;

  for (const doc of docs) {
    // Busca o full_text do documento para reprocessar
    const stored = await getDocumentWithFullText(doc.id);
    if (!stored) continue;

    // Deleta dados antigos
    await deleteOccurrencesForDocument(doc.id);
    await deleteEventsForDocument(doc.id);

    // Re-processa o texto completo
    const processed = processExtractedText(stored.full_text, stored.filename);

    // Reinsere o documento com estatísticas atualizadas
    await insertDocument({
      filename: stored.filename,
      uploadDate: stored.upload_date,
      fullText: processed.fullText,
      govticCount: processed.govticCount,
      disciplineCounts: processed.disciplineCounts,
    });

    if (processed.occurrences.length > 0) {
      await insertOccurrences(doc.id, processed.occurrences);
    }
    if (processed.evolutionEvents.length > 0) {
      await insertEvents(doc.id, processed.evolutionEvents);
    }

    totalEvents += processed.evolutionEvents.length;
  }

  return { processed: docs.length, events: totalEvents };
}
