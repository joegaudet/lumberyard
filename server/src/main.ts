// `npm start`: the server with the settings of the environment (README.md has the table).
import { createKb } from './app.ts'
import { PgBus } from './bus.ts'
import { readConfig } from './config.ts'
import { openDb } from './db.ts'

async function main(): Promise<void> {
  const config = readConfig(process.env, message => console.warn(`kb: ${message}`))
  const db = await openDb(config)
  console.log(
    `kb: database ${config.databaseUrl ? 'Postgres' : config.dataDir ? `PGlite in ${config.dataDir}` : 'PGlite in memory'}`,
  )
  // KB_BUS=1: more than one process serves the rooms (ADR-0007).
  const bus = config.bus ? await PgBus.open({ db, onError: error => console.error(error) }) : null
  const kb = await createKb({ config, db, bus })
  const { url } = await kb.listen()
  console.log(
    `kb: index ${config.index} (${kb.index.loaded ? kb.index.index.pages.length : 'not loaded'} pages)`,
  )
  console.log(`kb: listening on ${url}`)

  process.on('SIGHUP', () => {
    kb.reload().then(
      () => console.log('kb: reloaded the index, people.json and the flags'),
      (error: unknown) => console.error('kb: the reload failed', error),
    )
  })
  let stopping = false
  const stop = () => {
    if (stopping) return
    stopping = true
    console.log('kb: stopping')
    kb.close()
      .then(() => bus?.close())
      .then(() => db.close())
      .then(
        () => process.exit(0),
        (error: unknown) => {
          console.error(error)
          process.exit(1)
        },
      )
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}

main().catch((error: unknown) => {
  console.error(`kb: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
