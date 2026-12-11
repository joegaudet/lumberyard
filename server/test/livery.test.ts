// The livery of a team (PRD Re-skin and Team Livery, FR-10 to FR-15): the effective livery from
// the team, the repos or the default, and the routes that read and change it.
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import type { Kb } from '../src/app.ts'
import { tenantDb } from '../src/db.ts'
import type { Db } from '../src/db.ts'
import { DEFAULT_LIVERY, LiveryResolver, LiveryStore, markOf } from '../src/livery.ts'
import type { TeamLivery } from '../src/livery.ts'
import { CONFIGURED_TENANT } from '../src/tenant-hub.ts'
import type { Tenant, TenantStore } from '../src/tenants.ts'
import type { KbUser } from '../src/types.ts'
import { testDb } from './helpers.ts'
import { sessionOf, testKb } from './kb.ts'
import { ANA, CY } from './world.ts'

const ORIGIN = 'http://kb.test'
const ACME = {
  installationId: 601,
  accountId: 9101,
  account: 'Acme-Labs',
  accountType: 'Organization' as const,
}

let db: Db
let kb: Kb
let store: TenantStore
let acme: Tenant

before(async () => {
  db = await testDb()
})

after(async () => {
  await db.close()
})

beforeEach(async () => {
  ;({ kb } = await testKb(db))
  store = kb.tenants.store
  acme = await store.upsertInstalled(ACME)
  await store.setRepos(acme.id, [
    { repo: 'Acme-Labs/widgets', repoId: 1, private: false },
    { repo: 'Acme-Labs/handbook', repoId: 2, private: false },
    { repo: 'Acme-Labs/api', repoId: 3, private: false },
  ])
})

/** Gives a repo of Acme a built index with this livery (or none). */
async function repoLivery(repo: string, livery: Record<string, string> | null) {
  const slug = repo.split('/')[1] ?? repo
  // The server loads the index of the tenant from these rows (#22), so the project is complete.
  const project = {
    slug,
    repo,
    name: slug,
    docs: 'docs',
    pagesUrl: '',
    kb: '',
    problem: '',
    groups: [],
  }
  await db.query(`update tenant_repos set built = $2 where repo = $1`, [
    repo,
    JSON.stringify({ project, pages: [], paths: {}, root: null, livery }),
  ])
}

function call(path: string, user: KbUser | null, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (user) headers.set('cookie', sessionOf(user))
  if (init.method && init.method !== 'GET') headers.set('origin', ORIGIN)
  return kb.app.request(`${ORIGIN}${path}`, { ...init, headers })
}

const attributesOf = async (response: Response) =>
  ((await response.json()) as { data: { attributes: Record<string, unknown> } }).data.attributes

describe('the mark', () => {
  it('is the first letters of the words, or the start of one word, in capitals', () => {
    assert.equal(markOf('Acme-Labs'), 'AL')
    assert.equal(markOf('acme labs and co'), 'AL')
    assert.equal(markOf('Globex'), 'GL')
    assert.equal(markOf('x'), 'X')
    assert.equal(markOf('Ünïcode 42'), 'U4')
    assert.equal(markOf('—'), 'LY')
  })
})

describe('the effective livery (FR-11)', () => {
  it('is the Lumberyard default when no repo has a livery, with the mark of the team', async () => {
    await repoLivery('Acme-Labs/api', null)
    const livery = await new LiveryResolver(db).effective(acme)
    assert.deepEqual(livery, {
      ...DEFAULT_LIVERY,
      mark: 'AL',
      logoHash: null,
      source: 'default',
      sourceRepo: null,
    })
    assert.equal(livery.name, 'Lumberyard')
    assert.equal(livery.accent, '#8a5a2b')
    assert.equal(livery.accentDark, '#d9a46c')
    assert.equal(livery.paper, '#f4f3f0')
  })

  it('takes the first repo by name that has a livery, and the default for each missing value', async () => {
    await repoLivery('Acme-Labs/api', null)
    await repoLivery('Acme-Labs/widgets', { name: 'Widgets', accent: '#2f5bd3' })
    await repoLivery('Acme-Labs/handbook', { name: 'Acme Handbook', accent: '#8a5a2b' })
    assert.deepEqual(await new LiveryResolver(db).effective(acme), {
      name: 'Acme Handbook',
      mark: 'AH',
      accent: '#8a5a2b',
      accentDark: '#d9a46c',
      paper: '#f4f3f0',
      logoHash: null,
      source: 'repo',
      sourceRepo: 'Acme-Labs/handbook',
    })
  })

  it('names a repo livery with no name after the team', async () => {
    await repoLivery('Acme-Labs/widgets', { accentDark: '#8fb0ff' })
    const livery = await new LiveryResolver(db).effective(acme)
    assert.equal(livery.name, 'Acme-Labs')
    assert.equal(livery.mark, 'AL')
    assert.equal(livery.accentDark, '#8fb0ff')
    assert.equal(livery.sourceRepo, 'Acme-Labs/widgets')
  })

  it('takes the team livery before each repo', async () => {
    await repoLivery('Acme-Labs/handbook', { accent: '#8a5a2b' })
    const team: TeamLivery = {
      name: 'Acme Labs',
      mark: 'AL',
      accent: '#2f5bd3',
      accentDark: '#8fb0ff',
      paper: '#f2f4f8',
      logoHash: null,
    }
    const livery = await new LiveryResolver(db, { get: async () => team }).effective(acme)
    assert.deepEqual(livery, { ...team, source: 'team', sourceRepo: null })
  })

  it('does not see the repos of another tenant', async () => {
    const globex = await store.upsertInstalled({
      ...ACME,
      installationId: 602,
      accountId: 9102,
      account: 'Globex',
    })
    await store.setRepos(globex.id, [{ repo: 'Globex/aaa', repoId: 9, private: false }])
    await repoLivery('Globex/aaa', { accent: '#123456' })
    assert.equal((await new LiveryResolver(db).effective(acme)).source, 'default')
  })
})

describe('GET /livery (FR-15)', () => {
  it('gives the effective livery to a reader of a public team who is not signed in', async () => {
    await repoLivery('Acme-Labs/handbook', { name: 'Acme Labs', accent: '#2f5bd3' })
    const response = await call('/api/orgs/acme-labs/livery', null)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/vnd.api+json')
    assert.equal(response.headers.get('cache-control'), 'no-cache')
    const attributes = await attributesOf(response)
    assert.equal(attributes['accent'], '#2f5bd3')
    assert.equal(attributes['source'], 'repo')
    assert.equal(attributes['sourceRepo'], 'Acme-Labs/handbook')
  })

  it('hides a private team from a stranger, and gives it to a member', async () => {
    await store.setRepos(acme.id, [{ repo: 'Acme-Labs/handbook', repoId: 2, private: true }])
    kb.tenants.forget('acme-labs')
    assert.equal((await call('/api/orgs/acme-labs/livery', null)).status, 404)
    assert.equal((await call('/api/orgs/acme-labs/livery', ANA)).status, 404)
    await store.setMembership(acme.id, CY.id, 'member')
    assert.equal((await call('/api/orgs/acme-labs/livery', CY)).status, 200)
    assert.equal((await call('/api/orgs/no-such-team/livery', CY)).status, 404)
  })

  it('gives the default to the configured tenant, which has no repos', async () => {
    const attributes = await attributesOf(await call('/api/livery', null))
    assert.equal(attributes['source'], 'default')
    assert.equal(attributes['name'], 'Lumberyard')
  })
})

const ACME_LIVERY = {
  name: 'Acme Labs',
  mark: 'AL',
  accent: '#2f5bd3',
  accentDark: '#8fb0ff',
  paper: '#f2f4f8',
}

const put = (user: KbUser | null, attributes: unknown, org = 'acme-labs') =>
  call(`/api/orgs/${org}/livery`, user, {
    method: 'PUT',
    headers: { 'content-type': 'application/vnd.api+json' },
    body: JSON.stringify({ data: { type: 'livery', attributes } }),
  })

const remove = (user: KbUser | null) =>
  call('/api/orgs/acme-labs/livery', user, { method: 'DELETE' })

const effective = async () => new LiveryResolver(db, new LiveryStore(db)).effective(acme)

describe('the tenant_livery table (FR-10)', () => {
  it('keeps one row for each team, and each team sees only its own row', async () => {
    const liveries = new LiveryStore(db)
    await liveries.save(acme.id, ACME_LIVERY, CY.id)
    assert.deepEqual(await liveries.get(acme.id), { ...ACME_LIVERY, logoHash: null })
    assert.equal(await liveries.get(CONFIGURED_TENANT), null)
    const { rows } = await tenantDb(db, CONFIGURED_TENANT).query('select * from tenant_livery')
    assert.deepEqual(rows, [], 'row-level security hides the row of Acme')
    await liveries.delete(acme.id)
    assert.equal(await liveries.get(acme.id), null)
  })

  it('refuses a bad colour, name or mark with its check constraints', async () => {
    const insert = (row: Record<string, string>) =>
      tenantDb(db, acme.id).query(
        `insert into tenant_livery (name, mark, accent, accent_dark, paper) values ($1, $2, $3, $4, $5)`,
        [row['name'], row['mark'], row['accent'], row['accentDark'], row['paper']],
      )
    for (const bad of [
      { accent: 'blue' },
      { accentDark: '#8FB0FF' },
      { paper: '#f2f4f' },
      { name: '' },
      { name: 'x'.repeat(41) },
      { mark: 'ABCD' },
      { mark: 'A!' },
    ])
      await assert.rejects(insert({ ...ACME_LIVERY, ...bad }), JSON.stringify(bad))
    await insert(ACME_LIVERY)
  })
})

describe('PUT and DELETE /livery (FR-10, FR-12, FR-13)', () => {
  beforeEach(async () => {
    await repoLivery('Acme-Labs/handbook', { name: 'Acme Handbook', accent: '#8a5a2b' })
  })

  it('lets an owner save the team livery, and its source becomes team', async () => {
    await store.setMembership(acme.id, CY.id, 'owner')
    const response = await put(CY, { ...ACME_LIVERY, accent: '#2F5BD3' })
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/vnd.api+json')
    assert.deepEqual(await response.json(), {
      data: {
        type: 'livery',
        id: 'acme-labs',
        attributes: { ...ACME_LIVERY, logoUrl: null, source: 'team', sourceRepo: null },
      },
    })
    const again = await put(CY, ACME_LIVERY)
    assert.equal(again.status, 200, 'the same body gives the same row')
    assert.equal(
      (await attributesOf(await call('/api/orgs/acme-labs/livery', null)))['source'],
      'team',
    )
  })

  it('refuses an editor, a member and a reader who is not signed in with 403', async () => {
    for (const role of ['editor', 'member'] as const) {
      await store.setMembership(acme.id, CY.id, role)
      kb.tenants.forget('acme-labs')
      assert.equal((await put(CY, ACME_LIVERY)).status, 403, role)
      assert.equal((await remove(CY)).status, 403, role)
    }
    assert.equal((await put(null, ACME_LIVERY)).status, 403)
    assert.equal((await remove(null)).status, 403)
    assert.equal((await effective()).source, 'repo', 'the livery did not change')
  })

  it('hides a private team from a stranger with 404', async () => {
    await store.setRepos(acme.id, [{ repo: 'Acme-Labs/handbook', repoId: 2, private: true }])
    kb.tenants.forget('acme-labs')
    assert.equal((await put(null, ACME_LIVERY)).status, 404)
    assert.equal((await put(ANA, ACME_LIVERY)).status, 404)
    assert.equal((await remove(ANA)).status, 404)
  })

  it('refuses a low contrast with 422, the field and the ratio (FR-13)', async () => {
    await store.setMembership(acme.id, CY.id, 'owner')
    const response = await put(CY, { ...ACME_LIVERY, accent: '#7fa2f0' })
    assert.equal(response.status, 422)
    const { errors } = (await response.json()) as {
      errors: { status: string; source: { pointer: string }; detail: string }[]
    }
    assert.deepEqual(
      errors.map(e => [e.status, e.source.pointer, e.detail]),
      [['422', '/data/attributes/accent', 'The accent has 2.5:1 on white. Use 4.5:1 or more.']],
    )
    const near = await put(CY, { ...ACME_LIVERY, accent: '#777777', accentDark: '#3b4a8a' })
    assert.deepEqual(
      ((await near.json()) as { errors: { detail: string }[] }).errors.map(e => e.detail),
      [
        'The accent has 4.4:1 on white. Use 4.5:1 or more.',
        'The dark accent has 1.9:1 on #1f1f23. Use 4.5:1 or more.',
      ],
    )
    assert.equal((await effective()).source, 'repo')
  })

  it('refuses each bad field with 422 and a pointer to it', async () => {
    await store.setMembership(acme.id, CY.id, 'owner')
    const pointers = async (attributes: unknown) => {
      const response = await put(CY, attributes)
      assert.equal(response.status, 422)
      const { errors } = (await response.json()) as { errors: { source: { pointer: string } }[] }
      return errors.map(e => e.source.pointer)
    }
    assert.deepEqual(await pointers({ ...ACME_LIVERY, name: '  ' }), ['/data/attributes/name'])
    assert.deepEqual(await pointers({ ...ACME_LIVERY, name: 'x'.repeat(41) }), [
      '/data/attributes/name',
    ])
    assert.deepEqual(await pointers({ ...ACME_LIVERY, mark: 'ABCD' }), ['/data/attributes/mark'])
    assert.deepEqual(await pointers({ ...ACME_LIVERY, paper: 'white', accentDark: 7 }), [
      '/data/attributes/accentDark',
      '/data/attributes/paper',
    ])
    assert.deepEqual(await pointers(null), ['/data/attributes'])
    const raw = await call('/api/orgs/acme-labs/livery', CY, { method: 'PUT', body: 'nope' })
    assert.equal(raw.status, 422)
  })

  it('lets an owner go back to the repo livery, and then to the default', async () => {
    await store.setMembership(acme.id, CY.id, 'owner')
    await put(CY, ACME_LIVERY)
    let response = await remove(CY)
    assert.equal(response.status, 200)
    let attributes = await attributesOf(response)
    assert.equal(attributes['source'], 'repo')
    assert.equal(attributes['sourceRepo'], 'Acme-Labs/handbook')
    await repoLivery('Acme-Labs/handbook', null)
    response = await remove(CY)
    assert.equal(response.status, 200, 'a delete with no team livery is not an error')
    attributes = await attributesOf(response)
    assert.equal(attributes['source'], 'default')
  })
})
