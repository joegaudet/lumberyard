// Two instances of Lumberyard on one database and one bus (ADR-0007). Each request can go to
// any instance: a read of a repo on one instance changes the index on the other.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import type { Kb } from '../src/app.ts'
import { createKb } from '../src/app.ts'
import { PgBus } from '../src/bus.ts'
import type { Db } from '../src/db.ts'
import type { KbIndex } from '../src/index-source.ts'
import { signatureOf } from '../src/webhook.ts'
import { APP_KEY, FakeAppGitHub } from './fake-github-app.ts'
import { testDb } from './helpers.ts'
import { WEBHOOK_SECRET, sessionOf, testKb } from './kb.ts'
import { pageHtml } from './skillsaw-pages.ts'
import { ANA } from './world.ts'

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
