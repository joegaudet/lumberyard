// The database: a tiny interface with two implementations. `DATABASE_URL` set: Postgres through
// `pg`. Not set: PGlite, in memory or in `KB_DATA_DIR`. The SQL is the same for both.
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import { MIGRATIONS } from './migrations.ts'

export interface Db {
  query<R extends object = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: R[] }>
  /** Runs `work` in one transaction. A throw rolls it back. */
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>
  close(): Promise<void>
}

interface Queryable {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>
}

const run = async <R>(target: Queryable, sql: string, params: unknown[] = []) => ({
  rows: (await target.query(sql, params)).rows as R[],
})

/** A Db on a `pg` pool. */
export function postgresDb(connectionString: string): Db {
  const pool = new pg.Pool({ connectionString })
  return {
    query: (sql, params) => run(pool, sql, params),
    async transaction(work) {
      const client = await pool.connect()
      const tx: Db = {
        query: (sql, params) => run(client, sql, params),
        transaction: inner => inner(tx),
        close: async () => {},
      }
      try {
        await client.query('begin')
        const result = await work(tx)
        await client.query('commit')
        return result
      } catch (error) {
        await client.query('rollback')
        throw error
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
}

/** A Db on PGlite: in memory when `dataDir` is undefined. */
export async function pgliteDb(dataDir?: string): Promise<Db> {
  const lite = await PGlite.create(dataDir)
  const wrap = (target: Pick<PGlite, 'query'>): Db => ({
    query: (sql, params) => run(target, sql, params),
    transaction: work => lite.transaction(tx => work(wrap(tx))),
    close: () => lite.close(),
  })
  return wrap(lite)
}

/** The role that row-level security applies to (migration 2). */
export const APP_ROLE = 'lumberyard_app'

const SCOPE = `select set_config('role', '${APP_ROLE}', true), set_config('app.tenant_id', $1, true)`

/**
 * The database as one tenant sees it (ADR-0001). Each query runs in a transaction that takes the
 * role `lumberyard_app` and sets `app.tenant_id`, so row-level security gives only the rows of
 * the tenant, and a new row gets the tenant. `transaction` sets them once for all its queries.
 * The plain Db is the system: it is the owner of the tables and skips the policies.
 */
export function tenantDb(db: Db, tenantId: string): Db {
  if (!tenantId) throw new Error('A tenant database needs a tenant id.')
  const scoped = <T>(work: (tx: Db) => Promise<T>) =>
    db.transaction(async tx => {
      await tx.query(SCOPE, [tenantId])
      const inner: Db = {
        query: (sql, params) => tx.query(sql, params),
        transaction: nested => nested(inner),
        close: async () => {},
      }
      return work(inner)
    })
  return {
    query: <R extends object>(sql: string, params?: unknown[]) =>
      scoped(tx => tx.query<R>(sql, params)),
    transaction: scoped,
    close: async () => {},
  }
}

/** Opens the database of the config and brings its tables up to date. */
export async function openDb(options: {
  databaseUrl: string | null
  dataDir: string | null
}): Promise<Db> {
  const db = options.databaseUrl
    ? postgresDb(options.databaseUrl)
    : await pgliteDb(options.dataDir ?? undefined)
  await migrate(db)
  return db
}

/** Applies each migration that the database does not have, in order, one transaction each. */
export async function migrate(db: Db): Promise<number[]> {
  await db.query(
    'create table if not exists kb_migrations (version integer primary key, applied_at timestamptz not null default now())',
  )
  const applied: number[] = []
  for (const [index, sql] of MIGRATIONS.entries()) {
    const version = index + 1
    const done = await db.transaction(async tx => {
      // Two processes that start at the same time apply each migration once.
      await tx.query('select pg_advisory_xact_lock(81723)')
      const found = await tx.query('select 1 from kb_migrations where version = $1', [version])
      if (found.rows.length > 0) return false
      for (const statement of sql
        .split(/;\s*$/m)
        .map(s => s.trim())
        .filter(Boolean))
        await tx.query(statement)
      await tx.query('insert into kb_migrations (version) values ($1)', [version])
      return true
    })
    if (done) applied.push(version)
  }
  return applied
}
