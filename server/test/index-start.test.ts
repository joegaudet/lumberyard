// The start of an instance when the configured index does not load (ADR-0007). On Vercel each
// cold start loads it from the site, so a site that is down must not stop the app: the other
// tenants and the sign-in work, and the configured tenant answers 503 until its index loads.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import type { Db } from '../src/db.ts'
import { testDb } from './helpers.ts'
import { sessionOf, testKb } from './kb.ts'
import { ANA, FIXTURES } from './world.ts'

const ORIGIN = 'http://kb.test'
const INDEX_URL = 'https://site.test/knowledge-base/index.json'

let db: Db

before(async () => {
  db = await testDb()
})

after(async () => {
  await db.close()
})

/** A fetch of the index that fails while `down` is true, and counts the calls. */
async function site() {
  const text = await readFile(join(FIXTURES, 'index.json'), 'utf8')
  const state = { down: true, calls: 0 }
  const fetch = async (input: RequestInfo | URL) => {
    if (String(input) !== INDEX_URL) return new Response('not here', { status: 404 })
    state.calls++
    return state.down
      ? new Response('down', { status: 503 })
      : new Response(text, { headers: { 'content-type': 'application/json' } })
  }
  return { state, fetch }
}

describe('a start with no index', () => {
  it('starts, answers 503 for the configured tenant, and loads the index at the next reload', async t => {
    const { state, fetch } = await site()
    const { kb, errors } = await testKb(db, { KB_INDEX: INDEX_URL }, { fetch })
    t.after(() => kb.close())
    assert.equal(errors.length, 1, 'the failed load goes to onError')
    assert.equal(kb.index.loaded, false)

    const cookie = sessionOf(ANA)
    const me = await kb.app.request(`${ORIGIN}/api/me`, { headers: { cookie } })
    assert.equal(me.status, 200, 'the sign-in works')
    const index = await kb.app.request(`${ORIGIN}/api/index`, { headers: { cookie } })
    assert.equal(index.status, 503)
    const calls = state.calls
    await kb.app.request(`${ORIGIN}/api/index`, { headers: { cookie } })
    assert.equal(state.calls, calls, 'a request does not try again before 30 seconds')

    // The reload of the timer or of the cron job is not stopped by a failed load.
    await kb.reload()
    assert.equal(kb.index.loaded, false)
    state.down = false
    await kb.reload()
    assert.equal(kb.index.loaded, true)
    const loaded = await kb.app.request(`${ORIGIN}/api/index`, { headers: { cookie } })
    assert.equal(loaded.status, 200)
    assert.equal(((await loaded.json()) as { pages: unknown[] }).pages.length, 2)
  })
})
