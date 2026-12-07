// Two instances of Lumberyard on one database and one bus (ADR-0007). Each request can go to
// any instance: a read of a repo on one instance changes the index on the other.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import type { Kb } from '../src/app.ts'
import { createKb } from '../src/app.ts'
import { WebSocket } from 'ws'
import { PgBus } from '../src/bus.ts'
import type { Db } from '../src/db.ts'
import type { KbIndex } from '../src/index-source.ts'
import { fixtureRepo, seed, sessionCookie } from '../src/load.ts'
import { signatureOf } from '../src/webhook.ts'
import { APP_KEY, FakeAppGitHub } from './fake-github-app.ts'
import { testDb } from './helpers.ts'
import { SECRET, WEBHOOK_SECRET, sessionOf, testKb } from './kb.ts'
import { pageHtml } from './skillsaw-pages.ts'
import { ANA, CY, FIXTURES } from './world.ts'

const ORIGIN = 'http://kb.test'
const ENV = {
  GITHUB_APP_ID: '12345',
  GITHUB_APP_PRIVATE_KEY: APP_KEY.pem.replace(/\n/g, '\\n'),
  GITHUB_APP_SLUG: 'lumberyard',
}
const ACME = { id: 501, account: { id: 9001, login: 'Acme-Labs', type: 'Organization' } }
const BILLING = { id: 21, name: 'billing-api', full_name: 'Acme-Labs/billing-api', private: true }
const files = (title: string) => ({
  'docs/tree.json': JSON.stringify({ title: 'Billing API', groups: [], place: {} }),
  'docs/prd/2026-10-05-invoices/index.html': pageHtml({ title }),
})

let db: Db

before(async () => {
  db = await testDb()
})

after(async () => {
  await db.close()
})

async function deliver(kb: Kb, event: string, payload: unknown) {
  const body = JSON.stringify(payload)
  const response = await kb.app.request(`${ORIGIN}/api/github/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-github-event': event,
      'x-github-delivery': randomUUID(),
      'x-hub-signature-256': signatureOf(WEBHOOK_SECRET, body),
    },
    body,
  })
  return ((await response.json()) as { status?: string }).status
}

async function titles(kb: Kb): Promise<string[]> {
  const response = await kb.app.request(`${ORIGIN}/api/orgs/acme-labs/index`, {
    headers: { cookie: sessionOf(ANA) },
  })
  assert.equal(response.status, 200)
  return ((await response.json()) as KbIndex).pages.map(page => page.title)
}

/** Waits until `check` gives true, or fails after 2 seconds. */
async function until(check: () => Promise<boolean>): Promise<void> {
  for (let i = 0; i < 200; i++) {
    if (await check()) return
    await new Promise(r => setTimeout(r, 10))
  }
  assert.fail('in time')
}

describe('two instances on one bus', () => {
  it('load the index of a tenant again when the other instance reads a push', async () => {
    const gh = new FakeAppGitHub()
    gh.defaultPermission = 'none'
    gh.push('Acme-Labs/billing-api', files('Invoices'))
    const busA = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const busB = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const waited: Promise<unknown>[] = []
    const {
      kb: a,
      config,
      errors,
    } = await testKb(db, ENV, {
      fetch: gh.fetch,
      bus: busA,
      waitUntil: work => void waited.push(work),
    })
    const b = await createKb({
      config,
      db,
      fetch: gh.fetch,
      bus: busB,
      log: () => {},
      onError: e => void errors.push(e),
    })
    assert.notEqual(a.instance, b.instance)
    assert.equal(
      await deliver(a, 'installation', {
        action: 'created',
        installation: ACME,
        repositories: [BILLING],
        sender: { id: Number(ANA.id.slice(3)), login: ANA.login },
      }),
      'installed',
    )
    assert.ok(waited.length > 0, 'the read of the install goes to waitUntil')
    await Promise.all(waited)
    assert.deepEqual(await titles(b), ['Invoices'], 'instance B loads the tenant')
    // A push that instance A reads changes the index that instance B serves.
    gh.push('Acme-Labs/billing-api', files('Invoices 2'))
    const push = {
      ref: 'refs/heads/main',
      installation: { id: ACME.id },
      repository: { ...BILLING, default_branch: 'main' },
    }
    assert.equal(await deliver(a, 'push', push), 'indexing')
    await a.indexer?.idle()
    await until(async () => (await titles(b))[0] === 'Invoices 2')
    assert.deepEqual(errors, [])
    await a.close()
    await b.close()
    await busA.close()
    await busB.close()
  })
})

describe('a record setting on two instances', () => {
  it('reaches the other instance, so it does not sync a tenant in Postgres mode', async () => {
    const busA = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const busB = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const { kb: a, config, errors } = await testKb(db, {}, { bus: busA })
    const b = await createKb({
      config,
      db,
      bus: busB,
      log: () => {},
      onError: e => void errors.push(e),
    })
    const acme = await a.tenants.store.upsertInstalled({
      installationId: 701,
      accountId: 9201,
      account: 'Acme-Labs',
      accountType: 'Organization',
    })
    await a.tenants.store.setRepos(acme.id, [
      { repo: 'Acme-Labs/widgets', repoId: 7, private: true },
    ])
    await a.tenants.store.setMembership(acme.id, CY.id, 'owner')
    assert.equal((await b.tenants.get('acme-labs'))?.tenant.record, 'claude', 'B keeps the tenant')
    const answer = await a.app.request(`${ORIGIN}/api/orgs/acme-labs/storage`, {
      method: 'PATCH',
      headers: { cookie: sessionOf(CY), origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ record: 'postgres' }),
    })
    assert.equal(answer.status, 200)
    await until(async () => (await b.tenants.get('acme-labs'))?.tenant.record === 'postgres')
    assert.deepEqual(errors, [])
    await a.close()
    await b.close()
    await busA.close()
    await busB.close()
  })
})

/** A protocol client on the WebSocket of an instance. It keeps each message in a list. */
async function roomClient(url: string, cookie: string) {
  const response = await fetch(`${url}/api/token`, { headers: { cookie } })
  const { token } = (await response.json()) as { token: string }
  const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/dovetail/ws`, {
    headers: { origin: url },
  })
  const got: { type: string; ref?: string; room?: string; ops?: unknown[] }[] = []
  ws.on('message', data => got.push(JSON.parse(String(data))))
  await new Promise((done, failed) => {
    ws.once('open', done)
    ws.once('error', failed)
  })
  const send = (message: object) => ws.send(JSON.stringify(message))
  /** Waits for the first message that `match` takes, or fails after 2 seconds. */
  const next = async (match: (m: (typeof got)[number]) => boolean) => {
    for (let i = 0; i < 200 && !got.some(match); i++) await new Promise(r => setTimeout(r, 10))
    const found = got.find(match)
    assert.ok(found, `in time: ${JSON.stringify(got)}`)
    return found
  }
  send({ type: 'hello', versions: [1], token })
  await next(m => m.type === 'welcome')
  return { ws, send, next }
}

describe('the Dovetail rooms on two instances', () => {
  it('send a change of a room on one instance to the members on the other instance', async t => {
    const busA = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const busB = await PgBus.open({ db, onError: e => assert.fail(String(e)) })
    const noGitHub = async (input: RequestInfo | URL) => {
      throw new Error(`no request to GitHub: ${String(input)}`)
    }
    const { kb: a, config, errors } = await testKb(db, ENV, { fetch: noGitHub, bus: busA })
    const b = await createKb({
      config,
      db,
      fetch: noGitHub,
      bus: busB,
      log: () => {},
      onError: e => void errors.push(e),
    })
    t.after(async () => {
      await a.close()
      await b.close()
      await busA.close()
      await busB.close()
    })
    const made = await seed(db, {
      prefix: 'two',
      tenants: 1,
      people: 2,
      files: await fixtureRepo(FIXTURES),
    })
    const [tenant] = made.tenants
    assert.ok(tenant)
    const room = `${tenant.slug}/page:${made.pages[0]}`
    const onA = await roomClient(
      (await a.listen(0, '127.0.0.1')).url,
      sessionCookie(SECRET, tenant.people[0]!.id),
    )
    const onB = await roomClient(
      (await b.listen(0, '127.0.0.1')).url,
      sessionCookie(SECRET, tenant.people[1]!.id),
    )
    for (const c of [onA, onB]) {
      c.send({ type: 'join', id: 'j', room })
      await c.next(m => m.ref === 'j')
    }
    a.dovetail.publish(room, {
      data: { type: 'comment', id: randomUUID(), attributes: { body: 'From instance A' } },
    })
    const feed = await onB.next(m => m.type === 'feed')
    assert.equal(feed.room, room)
    assert.match(JSON.stringify(feed.ops), /From instance A/)
    onA.ws.close()
    onB.ws.close()
    assert.deepEqual(errors, [])
  })
})
