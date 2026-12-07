/**
 * @module lib/db/client
 *
 * ÚNICA fonte de conexão Neon (postgres.js) do projeto.
 * Toda interação com o banco deve passar por este `sql`.
 * Nenhuma API route ou serviço instancia `neon` diretamente.
 *
 * O cliente é criado de forma lazy (na primeira query) para garantir
 * que process.env.DATABASE_URL já esteja disponível no runtime do Vercel/Next.js.
 */

import { neon } from '@neondatabase/serverless';

// O Neon é usado exclusivamente como tagged template (sql`...`) em todo o projeto.
// Tipamos para que o resultado do tagged template seja any[], permitindo
// .map() e atribuições implícitas nos repositories sem alterar nenhum outro arquivo.
type NeonTaggedSql = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<any[]>; // eslint-disable-line @typescript-eslint/no-explicit-any

let _sql: NeonTaggedSql | null = null;

function getSql(): NeonTaggedSql {
  if (!_sql) {
    const connectionString = process.env.DATABASE_URL;
    
    // LOG TEMPORÁRIO — remover depois
    console.error('[NEON DEBUG] DATABASE_URL length:', connectionString?.length ?? 0);
    console.error('[NEON DEBUG] DATABASE_URL startsWith postgresql://:', connectionString?.startsWith('postgresql://'));
    console.error('[NEON DEBUG] DATABASE_URL startsWith postgres://:', connectionString?.startsWith('postgres://'));
    console.error('[NEON DEBUG] DATABASE_URL first 30 chars:', connectionString?.slice(0, 30) ?? 'undefined');

    if (
      !connectionString ||
      (!connectionString.startsWith('postgresql://') &&
        !connectionString.startsWith('postgres://'))
    ) {
      throw new Error(
        'DATABASE_URL ausente ou inválida. Defina a connection string completa do Neon nas variáveis de ambiente (Vercel ou .env.local).'
      );
    }
    _sql = neon(connectionString) as unknown as NeonTaggedSql;
  }
  return _sql;
}

// Função direta que mantém a API sql`...` sem precisar mudar todos os arquivos
// que importam `sql`. Ao ser chamada como tagged template, inicializa o cliente
// lazy (se ainda não foi) e delega ao cliente Neon real.
export const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
  return getSql()(strings, ...values);
}) as NeonTaggedSql;

export let isSchemaInitialized = false;

export function markSchemaInitialized(): void {
  isSchemaInitialized = true;
}
