// The bus between the instances (ADR-0007): Postgres LISTEN/NOTIFY, with a table for a message
// that is too large for one NOTIFY.
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { PgBus } from '../src/bus.ts'
import type { Db } from '../src/db.ts'
import { testDb } from './helpers.ts'

let db: Db

const fail = (error: unknown) => assert.fail(String(error))

before(async () => {
  db = await testDb()
})

after(async () => {
  await db.close()
})

/** Waits until `check` is true, or fails after 2 seconds. */
async function until(check: () => boolean): Promise<void> {
  for (let i = 0; i < 200 && !check(); i++) await new Promise(r => setTimeout(r, 10))
  assert.ok(check(), 'in time')
}

describe('the Postgres bus', () => {
  it('gives each message to each bus on the channel, in order, with the sender too', async () => {
    const a = await PgBus.open({ db, onError: fail })
    const b = await PgBus.open({ db, onError: fail })
    const onA: unknown[] = []
    const onB: unknown[] = []
    a.subscribe(m => onA.push(m))
    b.subscribe(m => onB.push(m))
    await a.publish({ n: 1 })
    await a.publish({ n: 2 })
    await b.publish({ n: 3 })
    await until(() => onA.length === 3 && onB.length === 3)
    assert.deepEqual(onB, [{ n: 1 }, { n: 2 }, { n: 3 }])
    assert.deepEqual(onA, onB)
    await a.close()
    await b.close()
  })

  it('sends a large message through the table, and keeps the order', async () => {
    const a = await PgBus.open({ db, onError: fail, maxPayload: 100 })
    const got: { n: number; text?: string }[] = []
    a.subscribe(m => got.push(m as { n: number }))
    const text = 'x'.repeat(5000)
    await a.publish({ n: 1, text })
    await a.publish({ n: 2 })
    await until(() => got.length === 2)
    assert.deepEqual(
      got.map(m => m.n),
      [1, 2],
    )
    assert.equal(got[0]?.text, text)
    const { rows } = await db.query<{ count: string | number }>(
      'select count(*) as count from bus_messages',
    )
    assert.equal(Number(rows[0]?.count), 1)
    await a.close()
  })

  it('deletes the old large messages', async () => {
    await db.query(
      "insert into bus_messages (body, created_at) values ('{}', now() - interval '2 hours')",
    )
    const kept = await db.query<{ id: string }>(
      "insert into bus_messages (body) values ('{}') returning id",
    )
    assert.equal(await PgBus.purge(db), 1)
    const { rows } = await db.query<{ id: string }>('select id from bus_messages')
    assert.ok(rows.some(r => String(r.id) === String(kept.rows[0]?.id)))
  })

  it('stops a listener, and gives an exception of a listener to onError', async () => {
    const errors: unknown[] = []
    const a = await PgBus.open({ db, onError: e => void errors.push(e) })
    const got: unknown[] = []
    const stop = a.subscribe(m => got.push(m))
    a.subscribe(() => {
      throw new Error('a bad listener')
    })
    await a.publish({ n: 1 })
    await until(() => got.length === 1 && errors.length === 1)
    stop()
    await a.publish({ n: 2 })
    await until(() => errors.length === 2)
    assert.deepEqual(got, [{ n: 1 }])
    await a.close()
  })
})
