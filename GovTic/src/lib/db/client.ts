/**
 * @module lib/db/client
 *
 * ÚNICA fonte de conexão Neon (postgres.js) do projeto.
 * Toda interação com o banco deve passar por este `sql`.
 * Nenhuma API route ou serviço instancia `neon` diretamente.
 */

import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL!);

/** Flag em memória para evitar re-inicializar o schema em cada operação. */
export let isSchemaInitialized = false;

/** Marca o schema como inicializado (chamado após initSchema sucesso). */
export function markSchemaInitialized(): void {
  isSchemaInitialized = true;
}
