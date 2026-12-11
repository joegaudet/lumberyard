// The livery of a team (PRD Re-skin and Team Livery, FR-10 to FR-15): the effective livery from
// the team, the repos or the default, and the routes that read and change it.
import assert from 'node:assert/strict'
import { after, before, beforeEach, describe, it } from 'node:test'
import type { Kb } from '../src/app.ts'
import type { Db } from '../src/db.ts'
import { DEFAULT_LIVERY, LiveryResolver, markOf } from '../src/livery.ts'
import type { TeamLivery } from '../src/livery.ts'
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
