/**
 * @module lib/db/repositories/documentRepository
 *
 * Acesso a dados da tabela `documents` apenas.
 * Sem classificação, sem Mermaid, sem lógica de negócio.
 */

import { sql, isSchemaInitialized, markSchemaInitialized } from '../client';
import type {
  DashboardStats,
  DataDiscipline,
} from '@/types';

/** Inicializa o esquema (idempotente). Chamado uma vez por processo. */
export async function initSchema(): Promise<void> {
  if (isSchemaInitialized) return;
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
      mention_count INTEGER NOT NULL DEFAULT 1,
      track TEXT NOT NULL DEFAULT 'atos_contratos'
    )
  `;

  // Migrações idempotentes para tabelas preexistentes
  await sql`ALTER TABLE evolution_events ADD COLUMN IF NOT EXISTS mention_count INTEGER NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE evolution_events ADD COLUMN IF NOT EXISTS track TEXT NOT NULL DEFAULT 'atos_contratos'`;

  // Índices
  await sql`CREATE INDEX IF NOT EXISTS idx_occurrences_document_id ON govtic_occurrences(document_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_documents_upload_date ON documents(upload_date DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_document_id ON evolution_events(document_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_reference_date ON evolution_events(reference_date)`;

  // Índices GIN (opcionais, isolados em try/catch)
  try {
    await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm`;
    await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_context_gin ON evolution_events USING gin(context gin_trgm_ops)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_evolution_events_summary_gin ON evolution_events USING gin(summary gin_trgm_ops)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_govtic_occurrences_context_gin ON govtic_occurrences USING gin(context gin_trgm_ops)`;
    await sql`CREATE INDEX IF NOT EXISTS idx_documents_full_text_gin ON documents USING gin(full_text gin_trgm_ops)`;
  } catch {
    // pg_trgm pode não estar disponível em todos os planos Neon
  }

  markSchemaInitialized();
}

/** Lista documentos com metadados (sem full_text para economizar banda). */
export async function listDocuments(): Promise<Array<{
  id: string;
  filename: string;
  upload_date: Date;
  govtic_count: number;
  discipline_counts: Record<DataDiscipline, number>;
  text_len: number;
}>> {
  const rows = await sql`
    SELECT id, filename, upload_date, govtic_count, discipline_counts,
           char_length(full_text) as text_len
    FROM documents
    ORDER BY upload_date DESC
  `;
  return rows.map((r) => ({
    id: r.id,
    filename: r.filename,
    upload_date: new Date(r.upload_date),
    govtic_count: r.govtic_count,
    discipline_counts: r.discipline_counts as Record<DataDiscipline, number>,
    text_len: Number(r.text_len),
  }));
}

/** Estatísticas do dashboard. */
export async function getStats(): Promise<DashboardStats> {
  const [row] = await sql`
    SELECT
      COUNT(*) as total_documents,
      COALESCE(SUM(govtic_count), 0) as total_govtic_mentions,
      COALESCE(SUM((discipline_counts->>'Análise de Dados')::int), 0) as analise_dados,
      COALESCE(SUM((discipline_counts->>'Ciência de Dados')::int), 0) as ciencia_dados,
      COALESCE(SUM((discipline_counts->>'Arquitetura de Dados')::int), 0) as arquitetura_dados,
      COALESCE(SUM((discipline_counts->>'Engenharia de Dados')::int), 0) as engenharia_dados
    FROM documents
  `;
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

/** Insere um documento e retorna o id. */
export async function insertDocument(doc: {
  filename: string;
  uploadDate: Date;
  fullText: string;
  govticCount: number;
  disciplineCounts: Record<DataDiscipline, number>;
}): Promise<string> {
  const MAX_FULL_TEXT_CHARS = 15000;
  let fullText = doc.fullText;
  if (fullText.length > MAX_FULL_TEXT_CHARS) {
    const govticRegex = /GOVTIC/gi;
    const chunks: string[] = [];
    let match;
    while ((match = govticRegex.exec(fullText)) !== null) {
      const start = Math.max(0, match.index - 500);
      const end = Math.min(fullText.length, match.index + 500);
      chunks.push(fullText.slice(start, end));
    }
    fullText = chunks.length > 0 ? chunks.join(' ... ') : fullText.slice(0, MAX_FULL_TEXT_CHARS);
  }

  const [result] = await sql`
    INSERT INTO documents (filename, upload_date, full_text, govtic_count, discipline_counts)
    VALUES (${doc.filename}, ${doc.uploadDate}, ${fullText}, ${doc.govticCount}, ${JSON.stringify(doc.disciplineCounts)})
    RETURNING id
  `;
  return result.id;
}

/** Deleta um documento (cascade remove occurrences e events). */
export async function deleteDocument(documentId: string): Promise<boolean> {
  const [result] = await sql`
    DELETE FROM documents
    WHERE id = ${documentId}
    RETURNING id
  `;
  // Limpeza extra de órfãos
  await sql`DELETE FROM evolution_events WHERE document_id NOT IN (SELECT id FROM documents)`;
  await sql`DELETE FROM govtic_occurrences WHERE document_id NOT IN (SELECT id FROM documents)`;
  return Boolean(result);
}

/** Retorna true se existe documento com o id. */
export async function documentExists(documentId: string): Promise<boolean> {
  const [row] = await sql`SELECT 1 AS exists FROM documents WHERE id = ${documentId} LIMIT 1`;
  return Boolean(row);
}

/** Retorna um documento com full_text (usado em reprocessamento). */
export async function getDocumentWithFullText(documentId: string): Promise<{
  id: string;
  filename: string;
  upload_date: Date;
  full_text: string;
} | null> {
  const [row] = await sql`
    SELECT id, filename, upload_date, full_text
    FROM documents
    WHERE id = ${documentId}
    LIMIT 1
  `;
  if (!row) return null;
  return {
    id: row.id,
    filename: row.filename,
    upload_date: new Date(row.upload_date),
    full_text: row.full_text,
  };
}
