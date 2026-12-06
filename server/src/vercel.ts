// The entry of the Vercel Function (ADR-0007). Vercel calls the HTTP server that this module
// exports, for each request and each WebSocket. The bus joins the instances, `waitUntil` keeps
// an instance alive for the reads of a webhook, and the pool closes its idle connections before
// the instance sleeps. `scripts/vercel-build.mjs` bundles this file.
import { fileURLToPath } from 'node:url'
import { attachDatabasePool, waitUntil } from '@vercel/functions'
import { createKb } from './app.ts'
import { PgBus } from './bus.ts'
import { readConfig } from './config.ts'
import { openDb } from './db.ts'

const onError = (error: unknown) => console.error(error)
// The build puts a copy of the built app next to the bundle.
process.env['KB_APP_DIST'] ??= fileURLToPath(new URL('./dist', import.meta.url))
process.env['KB_LOAD_FIXTURES'] ??= fileURLToPath(new URL('./fixtures', import.meta.url))
const config = readConfig(process.env, message => console.warn(`kb: ${message}`))
if (!config.databaseUrl) throw new Error('Set DATABASE_URL: a function has no disk for PGlite.')
const db = await openDb(config, { max: 5, onError, onPool: pool => attachDatabasePool(pool) })
const bus = await PgBus.open({ db, onError })
const kb = await createKb({ config: { ...config, bus: true }, db, bus, waitUntil, onError })

export default kb.httpServer()
