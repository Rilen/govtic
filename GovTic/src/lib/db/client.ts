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
// Tipamos o proxy para que o resultado do tagged template seja any[], permitindo
// .map() e atribuições implícitas nos repositories sem alterar nenhum outro arquivo.
type NeonTaggedSql = (
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<any[]>; // eslint-disable-line @typescript-eslint/no-explicit-any

let _sql: NeonTaggedSql | null = null;

function getSql(): NeonTaggedSql {
  if (!_sql) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString || !connectionString.startsWith('postgresql://')) {
      throw new Error(
        'DATABASE_URL ausente ou inválida. Defina a connection string completa do Neon nas variáveis de ambiente (Vercel ou .env.local).'
      );
    }
    _sql = neon(connectionString) as unknown as NeonTaggedSql;
  }
  return _sql;
}

// Proxy para manter a API atual (sql`...`) sem precisar mudar todos os arquivos que importam `sql`
export const sql = new Proxy({} as NeonTaggedSql, {
  get(_target, prop: keyof NeonTaggedSql) {
    const real = getSql();
    return Reflect.get(real, prop, real);
  },
  apply(_target, thisArg: unknown, args: Parameters<NeonTaggedSql>) {
    return Reflect.apply(getSql(), thisArg, args);
  },
});

export let isSchemaInitialized = false;

export function markSchemaInitialized(): void {
  isSchemaInitialized = true;
}
