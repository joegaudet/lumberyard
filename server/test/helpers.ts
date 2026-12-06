// Shared test helpers.
import { pgliteDb, migrate } from '../src/db.ts'
import type { Db } from '../src/db.ts'

/** A new database in memory, with the tables. */
export async function testDb(): Promise<Db> {
  const db = await pgliteDb()
  await migrate(db)
  return db
}

/** A clock that moves one second at each call, from a fixed time. */
export function stepClock(start = '2026-12-06T10:00:00.000Z'): () => string {
  let at = Date.parse(start)
  return () => {
    const now = new Date(at).toISOString()
    at += 1000
    return now
  }
}
