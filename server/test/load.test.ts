// The test tenants and the clients of the load test (NFR-6): the seed makes tenants whose people
// sign in with a signed cookie, the clients write comments over the WebSocket, and the remove
// deletes it all.
import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { Db } from '../src/db.ts'
import { tenantDb } from '../src/db.ts'
import { fixtureRepo, percentile, removeSeed, runLoad, seed, sessionCookie } from '../src/load.ts'
import { CONFIGURED_TENANT } from '../src/tenant-hub.ts'
import { APP_KEY } from './fake-github-app.ts'
import { testDb } from './helpers.ts'
import { SECRET, testKb } from './kb.ts'
import { FIXTURES } from './world.ts'

const PAGE = 'millwork/prd/2026-11-20-codegen'
// The deploy has the GitHub App, so it has the index of each installed tenant. The seeded tenants
// have no install, so no request goes to GitHub.
const ENV = {
  GITHUB_APP_ID: '12345',
  GITHUB_APP_PRIVATE_KEY: APP_KEY.pem.replace(/\n/g, '\\n'),
  GITHUB_APP_SLUG: 'lumberyard',
}
const noGitHub = async (input: RequestInfo | URL) => {
  throw new Error(`no request to GitHub: ${String(input)}`)
}

let db: Db

before(async () => {
  db = await testDb()
})

after(async () => {
  await db.close()
})

describe('the seed of the load test', () => {
  it('makes tenants whose people read their own tenant only, and removes them', async t => {
    const { kb } = await testKb(db, ENV, { fetch: noGitHub })
    t.after(() => kb.close())
    const files = await fixtureRepo(FIXTURES)
    const made = await seed(db, { prefix: 'load', tenants: 2, people: 2, files })
    assert.deepEqual(
      made.tenants.map(t => t.slug),
      ['load-01', 'load-02'],
    )
    assert.ok(made.pages.includes(PAGE), made.pages.join(', '))
    const [one, two] = made.tenants
    assert.ok(one && two)
    const cookie = sessionCookie(SECRET, one.people[0]!.id)
    const me = await kb.app.request('http://kb.test/api/me', { headers: { cookie } })
    assert.equal(me.status, 200)
    const tenants = ((await me.json()) as { meta: { tenants: { org: string; role: string }[] } })
      .meta.tenants
    assert.deepEqual(
      tenants.filter(t => t.org.startsWith('load-')),
      [{ ...tenants.find(t => t.org === 'load-01'), org: 'load-01', role: 'editor' }],
    )
    const index = await kb.app.request('http://kb.test/api/orgs/load-01/index', {
      headers: { cookie },
    })
    assert.equal(index.status, 200)
    const pages = ((await index.json()) as { pages: { id: string }[] }).pages.map(p => p.id)
    assert.deepEqual(pages, made.pages)
    const other = await kb.app.request('http://kb.test/api/orgs/load-02/index', {
      headers: { cookie },
    })
    assert.equal(other.status, 404, 'a private tenant does not tell a stranger that it exists')

    assert.equal(await removeSeed(db, 'load'), 2)
    const { rows } = await db.query("select id from users where id like 'seed:%'")
    assert.deepEqual(rows, [])
    const { rows: kept } = await db.query('select id from tenants')
    assert.deepEqual(
      kept.map(r => r['id']),
      [CONFIGURED_TENANT],
    )
  })
})

describe('the load clients', () => {
  it('write comments on the WebSocket, and give the time of each write', async t => {
    const { kb, errors } = await testKb(db, ENV, { fetch: noGitHub })
    t.after(() => kb.close())
    const { url } = await kb.listen(0, '127.0.0.1')
    const made = await seed(db, {
      prefix: 'load',
      tenants: 2,
      people: 2,
      files: await fixtureRepo(FIXTURES),
    })
    const clients = made.tenants.flatMap(t =>
      t.people.map(p => ({ slug: t.slug, cookie: sessionCookie(SECRET, p.id) })),
    )
    const result = await runLoad({ origin: url, clients, page: PAGE, everyMs: 100, forMs: 450 })
    assert.deepEqual(result.errors, [])
    assert.equal(result.joined, 4)
    assert.ok(result.writes >= 8, `writes: ${result.writes}`)
    assert.equal(result.acked, result.writes)
    assert.equal(result.rejected, 0)
    assert.equal(result.times.length, result.acked)
    assert.ok(result.pings.length > 0)
    const { rows } = await tenantDb(db, made.tenants[0]!.id).query<{ count: string | number }>(
      'select count(*) as count from comments',
    )
    assert.ok(Number(rows[0]?.count) >= 4, 'the comments are in the tenant')
    assert.deepEqual(errors, [])
  })

  it('let a member write, and give an error for a person with no role', async t => {
    const { kb } = await testKb(db, ENV, { fetch: noGitHub })
    t.after(() => kb.close())
    const { url } = await kb.listen(0, '127.0.0.1')
    const made = await seed(db, {
      prefix: 'load',
      tenants: 1,
      people: 1,
      files: await fixtureRepo(FIXTURES),
    })
    const person = made.tenants[0]!.people[0]!
    // The person is a member now: a member can comment on a page, so the writes go through.
    await tenantDb(db, made.tenants[0]!.id).query(
      "update memberships set role = 'member' where user_id = $1",
      [person.id],
    )
    const ok = await runLoad({
      origin: url,
      clients: [{ slug: 'load-01', cookie: sessionCookie(SECRET, person.id) }],
      page: PAGE,
      everyMs: 100,
      forMs: 150,
    })
    assert.deepEqual(ok.errors, [])
    // With no role, the join fails.
    await tenantDb(db, made.tenants[0]!.id).query('delete from memberships')
    const refused = await runLoad({
      origin: url,
      clients: [{ slug: 'load-01', cookie: sessionCookie(SECRET, person.id) }],
      page: PAGE,
      everyMs: 100,
      forMs: 150,
    })
    assert.equal(refused.joined, 0)
    assert.equal(refused.errors.length, 1)
  })

  it('give the value at a percentile', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1)
    assert.equal(percentile(values, 95), 95)
    assert.equal(percentile(values, 50), 50)
    assert.equal(percentile([7], 99), 7)
    assert.ok(Number.isNaN(percentile([], 95)))
  })
})
