/**
 * @module lib/db/client
 *
 * ÚNICA fonte de conexão Neon (postgres.js) do projeto.
 * Toda interação com o banco deve passar por este `sql`.
 * Nenhuma API route ou serviço instancia `neon` diretamente.
 */

import { neon } from '@neondatabase/serverless';

export const sql = neon(process.env.DATABASE_URL!);
