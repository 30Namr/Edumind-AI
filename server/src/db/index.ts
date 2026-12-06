import fs from 'fs';
import path from 'path';
import { Pool, types as pgTypes, type PoolClient } from 'pg';
import { env } from '../config/env';

/**
 * The only file that knows how to talk to the database.
 *
 *   - Production / Supabase / any PostgreSQL ....... the standard `pg` driver (connection pool)
 *   - Local development without PostgreSQL ......... PGlite, a real PostgreSQL that runs inside Node
 *     (DATABASE_URL empty -> ./.data, or `pglite://memory` for tests)
 *
 * Everything else in the app calls `query`, `queryOne` or `transaction` below.
 * Column names come back in camelCase (user_id -> userId) so the API matches the frontend.
 */

export type Row = Record<string, any>;
export interface QueryResult<T = Row> {
  rows: T[];
  rowCount: number;
}
export interface Queryable {
  /** One parameterised statement. Use $1, $2 ... placeholders — never string-concatenate user input. */
  query<T = Row>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  /** Several statements with no parameters (used by migrations). */
  exec(sql: string): Promise<void>;
}
export interface Database extends Queryable {
  kind: 'pg' | 'pglite';
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// ---- row helpers ----------------------------------------------------------------------------

const toCamel = (key: string) => key.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** snake_case keys -> camelCase (top level only, JSON column contents are left untouched). */
function normalizeRow(row: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(row)) {
    out[toCamel(key)] = typeof value === 'bigint' ? Number(value) : value;
  }
  return out;
}
const normalizeRows = <T>(rows: Row[]): T[] => rows.map(normalizeRow) as T[];

// count(*) etc. come back as bigint; the numbers here are always small, so give JavaScript numbers.
pgTypes.setTypeParser(20, (v: string) => parseInt(v, 10));

// ---- PostgreSQL (pg) ------------------------------------------------------------------------

function wrapPgClient(client: Pick<PoolClient, 'query'>): Queryable {
  return {
    async query<T>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params as any[]);
      return { rows: normalizeRows<T>(res.rows), rowCount: res.rowCount ?? res.rows.length };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

/**
 * Removes URL options that would override the TLS setting chosen below. node-postgres lets `sslmode=require`
 * in the URL win over the `ssl` option and then rejects the certificates of managed providers; Supabase's
 * pooler URLs (as added by the Vercel integration) also carry a `supa=` option the driver does not need.
 */
export function cleanConnectionString(url: string): string {
  const cleaned = url
    .replace(/([?&])(sslmode|sslcert|sslkey|sslrootcert|supa)=[^&]*/gi, '$1')
    .replace(/\?&/, '?')
    .replace(/&&+/g, '&')
    .replace(/[?&]$/, '');
  return cleaned;
}

function createPgDatabase(rawConnectionString: string): Database {
  const isLocal = /@(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(rawConnectionString);
  const useSsl = env.databaseSsl === 'true' || (env.databaseSsl === 'auto' && !isLocal);
  const connectionString = cleanConnectionString(rawConnectionString);
  const pool = new Pool({
    connectionString,
    max: env.databasePoolMax,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
    // Managed providers (Supabase, Neon, ...) present certificates signed by their own CA.
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
  // An idle connection can be dropped by the server; that must not crash the process.
  pool.on('error', (err) => console.error('[EduMind DB] Idle connection error:', err.message));

  const direct = wrapPgClient(pool);
  return {
    kind: 'pg',
    query: direct.query,
    exec: direct.exec,
    async transaction<T>(fn: (tx: Queryable) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await fn(wrapPgClient(client));
        await client.query('commit');
        return result;
      } catch (err) {
        try {
          await client.query('rollback');
        } catch {
          /* the original error is the one that matters */
        }
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

// ---- PGlite (embedded PostgreSQL for tests and zero-install local use) ----------------------

async function createPgliteDatabase(spec: string): Promise<Database> {
  // Resolved at runtime on purpose, so bundlers never ship the (large) embedded engine to production.
  const moduleName = '@electric-sql/pglite';
  const { PGlite } = await import(moduleName);
  const target = spec.replace(/^pglite:\/\//, '');
  const inMemory = target === '' || target === 'memory';
  const dataDir = path.resolve(target);
  if (!inMemory) fs.mkdirSync(path.dirname(dataDir), { recursive: true }); // PGlite only creates the last folder
  const db = inMemory ? new PGlite() : new PGlite(dataDir);
  await db.waitReady;

  const wrap = (client: any): Queryable => ({
    async query<T>(sql: string, params?: unknown[]) {
      const res = await client.query(sql, params as any[]);
      // PGlite reports affectedRows = 0 for SELECT; node-postgres reports the number of rows returned.
      return { rows: normalizeRows<T>(res.rows), rowCount: res.affectedRows || res.rows.length };
    },
    async exec(sql: string) {
      await client.exec(sql);
    },
  });
  const direct = wrap(db);
  return {
    kind: 'pglite',
    query: direct.query,
    exec: direct.exec,
    transaction: <T>(fn: (tx: Queryable) => Promise<T>) => db.transaction((tx: any) => fn(wrap(tx))),
    close: () => db.close(),
  };
}

// ---- shared instance ------------------------------------------------------------------------

let instance: Promise<Database> | undefined;

async function createDatabase(): Promise<Database> {
  const url = env.databaseUrl;
  if (/^pglite:/.test(url)) return createPgliteDatabase(url);
  if (url) return createPgDatabase(url);

  if (env.isProduction) {
    throw new Error('DATABASE_URL is not set. Add your PostgreSQL / Supabase connection string to the environment.');
  }
  console.log('[EduMind DB] DATABASE_URL is not set - using an embedded local PostgreSQL in ./.data (development only).');
  return createPgliteDatabase('pglite://./.data/edumind');
}

export function getDatabase(): Promise<Database> {
  if (!instance) {
    instance = createDatabase().catch((err) => {
      instance = undefined; // allow a retry on the next call
      throw err;
    });
  }
  return instance;
}

/** Use a database you created yourself (tests). */
export function useDatabase(db: Database): void {
  instance = Promise.resolve(db);
}

export async function closeDatabase(): Promise<void> {
  if (!instance) return;
  const db = await instance;
  instance = undefined;
  await db.close();
}

export async function query<T = Row>(sql: string, params?: unknown[]): Promise<QueryResult<T>> {
  return (await getDatabase()).query<T>(sql, params);
}

export async function queryOne<T = Row>(sql: string, params?: unknown[]): Promise<T | undefined> {
  return (await query<T>(sql, params)).rows[0];
}

export async function transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
  return (await getDatabase()).transaction(fn);
}

/** True when a PostgreSQL error is "unique constraint violated" (e.g. duplicate email). */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/** True when the text is a well-formed UUID (guards `where id = $1` against 22P02 errors). */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
