import { neon } from '@neondatabase/serverless';
import type { ProcessedDocument, GovticOccurrence, DataDiscipline, EvolutionEvent, GovticEntity, MilestoneType } from '@/types';
import { processExtractedText } from '@/lib/pdf-processor';

const sql = neon(process.env.DATABASE_URL!);

// Flag in-memory para evitar rodar DDL em toda requisição
let isInitialized = false;

export async function initDatabase() {
  if (isInitialized) return;
  try {
    await sql`
      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        filename TEXT NOT NULL,
        upload_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        full_text TEXT NOT NULL,
        govtic_count INTEGER NOT NULL DEFAULT 0,
        discipline_counts JSONB NOT NULL DEFAULT '{}'
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS govtic_occurrences (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        discipline TEXT NOT NULL,
        context TEXT NOT NULL,
        position INTEGER NOT NULL
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS evolution_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        document_filename TEXT NOT NULL,
        reference_date TEXT NOT NULL,
        extracted_date_text TEXT NOT NULL,
        milestone_type TEXT NOT NULL,
        entities JSONB NOT NULL DEFAULT '[]',
        summary TEXT NOT NULL,
        discipline TEXT NOT NULL,
        context TEXT NOT NULL,
        position INTEGER NOT NULL,
        mention_count INTEGER NOT NULL DEFAULT 1
      )
    `;

    // Migração idempotente: adicionar colunas que possam faltar em tabelas preexistentes
    await sql`ALTER TABLE evolution_events ADD COLUMN IF NOT EXISTS mention_count INTEGER NOT NULL DEFAULT 1`;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_occurrences_document_id ON govtic_occurrences(document_id)
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_documents_upload_date ON documents(upload_date DESC)
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_evolution_events_document_id ON evolution_events(document_id)
    `;

    await sql`
      CREATE INDEX IF NOT EXISTS idx_evolution_events_reference_date ON evolution_events(reference_date)
    `;

    // Índices GIN com pg_trgm - isolados em try/catch próprio para não abortar initDatabase
    try {
      await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
      await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_context_gin ON evolution_events USING gin(context gin_trgm_ops)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_summary_gin ON evolution_events USING gin(summary gin_trgm_ops)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_govtic_occurrences_context_gin ON govtic_occurrences USING gin(context gin_trgm_ops)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_documents_full_text_gin ON documents USING gin(full_text gin_trgm_ops)`;
    } catch (extErr) {
      // pg_trgm pode não estar disponível em todos os planos Neon; índices GIN são opcionais
      console.warn('Índices GIN/pg_trgm não disponíveis:', extErr instanceof Error ? extErr.message : extErr);
    }

    isInitialized = true;
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === '42P01' || pgErr?.code === '42P07') {
      isInitialized = true;
    } else {
      throw err;
    }
  }
}

const MAX_FULL_TEXT_CHARS = 15000;

function truncateFullText(text: string): string {
  if (text.length <= MAX_FULL_TEXT_CHARS) return text;
  // Mantém apenas os trechos com GOVTIC + contexto, descartando o resto
  const govticRegex = /GOVTIC/gi;
  const chunks: string[] = [];
  let match;
  while ((match = govticRegex.exec(text)) !== null) {
    const start = Math.max(0, match.index - 500);
    const end = Math.min(text.length, match.index + 500);
    chunks.push(text.slice(start, end));
  }
  if (chunks.length > 0) {
    return chunks.join(' ... ');
  }
  return text.slice(0, MAX_FULL_TEXT_CHARS);
}

export async function saveDocument(doc: Omit<ProcessedDocument, 'id'>): Promise<ProcessedDocument> {
  const truncatedText = truncateFullText(doc.fullText);
  const result = await sql`
    INSERT INTO documents (filename, upload_date, full_text, govtic_count, discipline_counts)
    VALUES (${doc.filename}, ${doc.uploadDate}, ${truncatedText}, ${doc.govticCount}, ${JSON.stringify(doc.disciplineCounts)})
    RETURNING id, filename, upload_date, full_text, govtic_count, discipline_counts
  `;

  const savedDoc = result[0];
  const documentId = savedDoc.id;

  if (doc.occurrences.length > 0) {
    for (const occ of doc.occurrences) {
      await sql`
        INSERT INTO govtic_occurrences (document_id, discipline, context, position)
        VALUES (${documentId}, ${occ.discipline}, ${occ.context}, ${occ.position})
      `;
    }
  }

  if (doc.evolutionEvents.length > 0) {
    for (const event of doc.evolutionEvents) {
      await sql`
        INSERT INTO evolution_events (
          document_id, document_filename, reference_date, extracted_date_text,
          milestone_type, entities, summary, discipline, context, position, mention_count
        )
        VALUES (
          ${documentId}, ${event.documentFilename}, ${event.referenceDate}, ${event.extractedDateText},
          ${event.milestoneType}, ${JSON.stringify(event.entities)}, ${event.summary},
          ${event.discipline}, ${event.context}, ${event.position}, ${event.mentionCount}
        )
      `;
    }
  }

  return {
    id: savedDoc.id,
    filename: savedDoc.filename,
    uploadDate: new Date(savedDoc.upload_date),
    fullText: savedDoc.full_text,
    govticCount: savedDoc.govtic_count,
    occurrences: doc.occurrences,
    evolutionEvents: doc.evolutionEvents,
    disciplineCounts: savedDoc.discipline_counts as Record<DataDiscipline, number>,
  };
}

export async function reprocessDocument(documentId: string): Promise<ProcessedDocument | null> {
  const docs = await sql`
    SELECT id, filename, upload_date, full_text, govtic_count, discipline_counts
    FROM documents
    WHERE id = ${documentId}
  `;

  if (docs.length === 0) return null;

  const doc = docs[0];
  const uploadDate = new Date(doc.upload_date);

  const processed = processExtractedText(doc.full_text, doc.filename, uploadDate);

  await sql`DELETE FROM govtic_occurrences WHERE document_id = ${documentId}`;
  await sql`DELETE FROM evolution_events WHERE document_id = ${documentId}`;

  const result = await sql`
    UPDATE documents 
    SET govtic_count = ${processed.govticCount}, discipline_counts = ${JSON.stringify(processed.disciplineCounts)}
    WHERE id = ${documentId}
    RETURNING id, filename, upload_date, full_text, govtic_count, discipline_counts
  `;

  const savedDoc = result[0];
  const savedDocId = savedDoc.id;

  if (processed.occurrences.length > 0) {
    for (const occ of processed.occurrences) {
      await sql`
        INSERT INTO govtic_occurrences (document_id, discipline, context, position)
        VALUES (${savedDocId}, ${occ.discipline}, ${occ.context}, ${occ.position})
      `;
    }
  }

  if (processed.evolutionEvents.length > 0) {
    for (const event of processed.evolutionEvents) {
      await sql`
        INSERT INTO evolution_events (
          document_id, document_filename, reference_date, extracted_date_text,
          milestone_type, entities, summary, discipline, context, position, mention_count
        )
        VALUES (
          ${savedDocId}, ${event.documentFilename}, ${event.referenceDate}, ${event.extractedDateText},
          ${event.milestoneType}, ${JSON.stringify(event.entities)}, ${event.summary},
          ${event.discipline}, ${event.context}, ${event.position}, ${event.mentionCount}
        )
      `;
    }
  }

  return {
    id: savedDoc.id,
    filename: savedDoc.filename,
    uploadDate: new Date(savedDoc.upload_date),
    fullText: savedDoc.full_text,
    govticCount: savedDoc.govtic_count,
    occurrences: processed.occurrences,
    evolutionEvents: processed.evolutionEvents,
    disciplineCounts: savedDoc.discipline_counts as Record<DataDiscipline, number>,
  };
}

export async function reprocessAllDocuments(): Promise<{ processed: number; events: number }> {
  const docs = await sql`
    SELECT id FROM documents ORDER BY upload_date DESC
  `;

  let totalEvents = 0;
  for (const doc of docs) {
    const result = await reprocessDocument(doc.id);
    if (result) {
      totalEvents += result.evolutionEvents.length;
    }
  }

  return { processed: docs.length, events: totalEvents };
}

export async function getDocuments(): Promise<ProcessedDocument[]> {
  // NÃO selecionar full_text (coluna pesada) na listagem - apenas metadados
  const docs = await sql`
    SELECT id, filename, upload_date, govtic_count, discipline_counts,
           char_length(full_text) as text_len
    FROM documents
    ORDER BY upload_date DESC
  `;

  const occurrences = await sql`
    SELECT document_id, discipline, context, position
    FROM govtic_occurrences
    ORDER BY document_id, position
  `;

  const evolutionEvents = await sql`
    SELECT id, document_id, document_filename, reference_date, extracted_date_text,
           milestone_type, entities, summary, discipline, context, position, mention_count
    FROM evolution_events
    ORDER BY reference_date ASC, document_id, position
  `;

  const occByDoc = new Map<string, GovticOccurrence[]>();
  for (const occ of occurrences) {
    if (!occByDoc.has(occ.document_id)) {
      occByDoc.set(occ.document_id, []);
    }
    occByDoc.get(occ.document_id)!.push({
      discipline: occ.discipline as DataDiscipline,
      context: occ.context,
      position: occ.position,
    });
  }

  const eventsByDoc = new Map<string, EvolutionEvent[]>();
  for (const event of evolutionEvents) {
    if (!eventsByDoc.has(event.document_id)) {
      eventsByDoc.set(event.document_id, []);
    }
    eventsByDoc.get(event.document_id)!.push({
      id: event.id,
      documentId: event.document_id,
      documentFilename: event.document_filename,
      referenceDate: event.reference_date,
      extractedDateText: event.extracted_date_text,
      milestoneType: event.milestone_type as MilestoneType,
      entities: event.entities as GovticEntity[],
      summary: event.summary,
      discipline: event.discipline as DataDiscipline,
      context: event.context,
      position: event.position,
      mentionCount: event.mention_count,
    });
  }

  return docs.map(doc => ({
    id: doc.id,
    filename: doc.filename,
    uploadDate: new Date(doc.upload_date),
    fullText: '', // full_text não é retornado na listagem para economizar banda
    govticCount: doc.govtic_count,
    occurrences: occByDoc.get(doc.id) || [],
    evolutionEvents: eventsByDoc.get(doc.id) || [],
    disciplineCounts: doc.discipline_counts as Record<DataDiscipline, number>,
  }));
}

export async function getTimelineData(): Promise<{ events: EvolutionEvent[]; mermaidDiagram: string }> {
  const events = await sql`
    SELECT e.id, e.document_id, e.document_filename, e.reference_date, e.extracted_date_text,
           e.milestone_type, e.entities, e.summary, e.discipline, e.context, e.position, e.mention_count
    FROM evolution_events e
    INNER JOIN documents d ON d.id = e.document_id
    ORDER BY e.reference_date ASC, e.document_id, e.position
  `;

  const evolutionEvents: EvolutionEvent[] = events.map(event => ({
    id: event.id,
    documentId: event.document_id,
    documentFilename: event.document_filename,
    referenceDate: event.reference_date,
    extractedDateText: event.extracted_date_text,
    milestoneType: event.milestone_type as MilestoneType,
    entities: event.entities as GovticEntity[],
    summary: event.summary,
    discipline: event.discipline as DataDiscipline,
    context: event.context,
    position: event.position,
    mentionCount: event.mention_count,
  }));

  const mermaidDiagram = generateMermaidDiagram(evolutionEvents);

  return { events: evolutionEvents, mermaidDiagram };
}

export async function deleteDocument(documentId: string): Promise<boolean> {
  // Delete document (ON DELETE CASCADE handles occurrences and evolution_events)
  const result = await sql`
    DELETE FROM documents
    WHERE id = ${documentId}
    RETURNING id
  `;

  // Clean any orphan events (no valid document_id) as extra safety
  await sql`
    DELETE FROM evolution_events
    WHERE document_id NOT IN (SELECT id FROM documents)
  `;

  await sql`
    DELETE FROM govtic_occurrences
    WHERE document_id NOT IN (SELECT id FROM documents)
  `;

  return result.length > 0;
}

export async function getOrphanEventsCount(): Promise<number> {
  const result = await sql`
    SELECT COUNT(*) as cnt
    FROM evolution_events
    WHERE document_id NOT IN (SELECT id FROM documents)
  `;
  return Number(result[0]?.cnt || 0);
}

function generateMermaidDiagram(events: EvolutionEvent[]): string {
  if (events.length === 0) {
    return '';
  }

  // Consolidar/agrupar marcos por data e limitar a top 25 nós mais relevantes
  const MAX_NODES = 25;
  const MAX_SUMMARY_LEN = 60;

  // Agrupar por reference_date + milestone_type para evitar duplicatas
  const grouped: Map<string, EvolutionEvent> = new Map();
  for (const event of events) {
    const key = `${event.referenceDate}|${event.milestoneType}`;
    if (!grouped.has(key)) {
      grouped.set(key, event);
    }
  }

  const consolidatedEvents = Array.from(grouped.values())
    .slice(0, MAX_NODES);

  const lines: string[] = ['timeline', '    title Evolução GOVTIC'];

  const groupedByYear: Record<string, EvolutionEvent[]> = {};
  for (const event of consolidatedEvents) {
    const year = extractYear(event.referenceDate) || 'Sem data';
    if (!groupedByYear[year]) {
      groupedByYear[year] = [];
    }
    groupedByYear[year].push(event);
  }

  const sortedYears = Object.keys(groupedByYear).sort();

  for (const year of sortedYears) {
    const yearEvents = groupedByYear[year];
    lines.push(`    section ${year}`);

    for (const event of yearEvents) {
      const dateLabel = formatDateLabel(event.referenceDate);
      const entityLabels = event.entities.length > 0 ? ` [${event.entities.join(', ')}]` : '';
      const summary = event.summary.length > MAX_SUMMARY_LEN
        ? event.summary.slice(0, MAX_SUMMARY_LEN - 3) + '...'
        : event.summary;
      const milestoneLabel = `${event.milestoneType}: ${summary}${entityLabels}`;
      lines.push(`      ${dateLabel} : ${escapeMermaid(milestoneLabel)}`);
    }
  }

  return lines.join('\n');
}

function extractYear(dateStr: string): string | null {
  const match = dateStr.match(/(\d{4})/);
  return match ? match[1] : null;
}

function formatDateLabel(dateStr: string): string {
  const fullMatch = dateStr.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (fullMatch) {
    return `${fullMatch[1].padStart(2, '0')}/${fullMatch[2].padStart(2, '0')}/${fullMatch[3]}`;
  }
  const monthYearMatch = dateStr.match(/(\d{1,2})[\/\-\.](\d{4})/);
  if (monthYearMatch) {
    return `${monthYearMatch[1].padStart(2, '0')}/${monthYearMatch[2]}`;
  }
  const yearMatch = dateStr.match(/(\d{4})/);
  if (yearMatch) {
    return yearMatch[1];
  }
  return dateStr;
}

function escapeMermaid(text: string): string {
  return text
    .replace(/:/g, '&#58;')       // colon - timeline section/item separator
    .replace(/;/g, '&#59;')       // semicolon - statement terminator
    .replace(/#/g, '&#35;')       // hash - comment marker
    .replace(/\|/g, '&#124;')     // pipe - section separator
    .replace(/"/g, '&quot;')      // double quote
    .replace(/'/g, '&#39;')       // single quote
    .replace(/\n/g, '&#10;')      // newline
    .replace(/\r/g, '&#13;')      // carriage return
    .replace(/\[/g, '&#91;')      // opening bracket
    .replace(/\]/g, '&#93;');     // closing bracket
}

export async function getDashboardStats() {
  const stats = await sql`
    SELECT 
      COUNT(*) as total_documents,
      COALESCE(SUM(govtic_count), 0) as total_govtic_mentions,
      COALESCE(SUM((discipline_counts->>'Análise de Dados')::int), 0) as analise_dados,
      COALESCE(SUM((discipline_counts->>'Ciência de Dados')::int), 0) as ciencia_dados,
      COALESCE(SUM((discipline_counts->>'Arquitetura de Dados')::int), 0) as arquitetura_dados,
      COALESCE(SUM((discipline_counts->>'Engenharia de Dados')::int), 0) as engenharia_dados
    FROM documents
  `;

  const row = stats[0];
  return {
    totalDocuments: Number(row.total_documents),
    totalGovticMentions: Number(row.total_govtic_mentions),
    disciplineDistribution: {
      'Análise de Dados': Number(row.analise_dados),
      'Ciência de Dados': Number(row.ciencia_dados),
      'Arquitetura de Dados': Number(row.arquitetura_dados),
      'Engenharia de Dados': Number(row.engenharia_dados),
    },
  };
}
