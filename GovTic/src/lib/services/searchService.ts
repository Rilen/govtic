/**
 * @module lib/services/searchService
 *
 * Regras de negócio para busca global: consulta eventos, documentos e
 * ocorrências, combina e deduplica resultados.
 * Usa `sql` diretamente (é lógica de negócio de busca, não CRUD simples).
 */

import { sql } from '@/lib/db/client';
import { initSchema } from '@/lib/db/repositories/documentRepository';
import type { SearchResponse, SearchResult, DateRange, DataDiscipline } from '@/types';

function extractSnippet(text: string, searchTerm: string, windowSize = 200): string {
  if (!text) return '';
  const lowerText = text.toLowerCase();
  const lowerTerm = searchTerm.toLowerCase();
  const idx = lowerText.indexOf(lowerTerm);
  if (idx === -1) return text.slice(0, windowSize * 2).trim();
  const start = Math.max(0, idx - windowSize);
  const end = Math.min(text.length, idx + searchTerm.length + windowSize);
  return text.slice(start, end).trim();
}

function highlightTerm(text: string, searchTerm: string): string {
  if (!searchTerm || !text) return text;
  const lowerText = text.toLowerCase();
  const lowerTerm = searchTerm.toLowerCase();
  const occurrences: Array<{ start: number; end: number }> = [];
  let searchIdx = 0;
  while ((searchIdx = lowerText.indexOf(lowerTerm, searchIdx)) !== -1) {
    occurrences.push({ start: searchIdx, end: searchIdx + lowerTerm.length });
    searchIdx += lowerTerm.length;
  }
  if (occurrences.length === 0) return text;
  let result = '';
  let lastEnd = 0;
  for (const occ of occurrences) {
    result += text.slice(lastEnd, occ.start);
    result += `<mark>${text.slice(occ.start, occ.end)}</mark>`;
    lastEnd = occ.end;
  }
  result += text.slice(lastEnd);
  return result;
}

/** Executa a busca global nos três repositórios de dados. */
export async function searchGlobal({
  query,
  discipline,
  limit,
}: {
  query: string;
  discipline: string;
  limit: number;
}): Promise<SearchResponse> {
  await initSchema();

  if (!query.trim()) {
    return {
      query: '',
      results: [],
      total: 0,
      dateRange: { start: null, end: null },
    };
  }

  const searchPattern = `%${query}%`;

  // 1) Eventos evolutivos
  const eventsResults = await sql`
    SELECT
      ee.id, ee.document_id, ee.document_filename, ee.reference_date,
      ee.extracted_date_text, ee.milestone_type, ee.entities, ee.summary,
      ee.discipline, ee.context, ee.position, d.upload_date
    FROM evolution_events ee
    JOIN documents d ON d.id = ee.document_id
    WHERE (
      ee.context ILIKE ${searchPattern}
      OR ee.summary ILIKE ${searchPattern}
      OR ee.document_filename ILIKE ${searchPattern}
    )
    ${discipline !== 'all' ? sql`AND ee.discipline = ${discipline}` : sql``}
    ORDER BY ee.reference_date ASC
    LIMIT ${limit}
  `;

  // 2) Documentos (full_text)
  const docsResults = await sql`
    SELECT d.id, d.filename, d.upload_date, d.full_text, d.govtic_count, d.discipline_counts
    FROM documents d
    WHERE d.full_text ILIKE ${searchPattern}
    ORDER BY d.upload_date DESC
    LIMIT ${limit}
  `;

  // 3) Ocorrências
  const occResults = await sql`
    SELECT go.id, go.document_id, go.discipline, go.context, go.position,
           d.filename, d.upload_date
    FROM govtic_occurrences go
    JOIN documents d ON d.id = go.document_id
    WHERE go.context ILIKE ${searchPattern}
    ${discipline !== 'all' ? sql`AND go.discipline = ${discipline}` : sql``}
    ORDER BY go.position ASC
    LIMIT ${limit}
  `;

  const allResults: SearchResult[] = [];

  for (const ev of eventsResults) {
    const snippet = extractSnippet(ev.context, query);
    allResults.push({
      type: 'event',
      id: ev.id,
      documentId: ev.document_id,
      documentFilename: ev.document_filename,
      referenceDate: ev.reference_date,
      snippet,
      highlightedSnippet: highlightTerm(snippet, query),
      milestoneType: ev.milestone_type,
      entities: ev.entities as string[],
      discipline: ev.discipline as DataDiscipline,
      context: ev.context,
      position: ev.position,
      uploadDate: ev.upload_date,
    });
  }

  for (const doc of docsResults) {
    const snippet = extractSnippet(doc.full_text, query);
    allResults.push({
      type: 'document',
      id: doc.id,
      documentId: doc.id,
      documentFilename: doc.filename,
      referenceDate: doc.upload_date,
      snippet,
      highlightedSnippet: highlightTerm(snippet, query),
      milestoneType: null,
      entities: [],
      discipline: null,
      context: doc.full_text,
      position: null,
      uploadDate: doc.upload_date,
    });
  }

  for (const occ of occResults) {
    const snippet = extractSnippet(occ.context, query);
    allResults.push({
      type: 'occurrence',
      id: occ.id,
      documentId: occ.document_id,
      documentFilename: occ.filename,
      referenceDate: occ.upload_date,
      snippet,
      highlightedSnippet: highlightTerm(snippet, query),
      milestoneType: null,
      entities: [],
      discipline: occ.discipline as DataDiscipline,
      context: occ.context,
      position: occ.position,
      uploadDate: occ.upload_date,
    });
  }

  // Ordenar por data de referência
  allResults.sort((a, b) => {
    if (!a.referenceDate && !b.referenceDate) return 0;
    if (!a.referenceDate) return 1;
    if (!b.referenceDate) return -1;
    return a.referenceDate.localeCompare(b.referenceDate);
  });

  const dates = allResults
    .map((r) => r.referenceDate)
    .filter(Boolean) as string[];
  const dateRange: DateRange = dates.length > 0
    ? { start: dates[0], end: dates[dates.length - 1] }
    : { start: null, end: null };

  return {
    query,
    results: allResults,
    total: allResults.length,
    dateRange,
  };
}
