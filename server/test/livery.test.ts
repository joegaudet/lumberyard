// The livery of a team (PRD Re-skin and Team Livery, FR-10 to FR-15): the effective livery from
// the team, the repos or the default, and the routes that read and change it.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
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

  it('takes the default for a repo colour that fails the contrast rule (FR-13)', async () => {
    await repoLivery('Acme-Labs/handbook', { accent: '#7fa2f0', accentDark: '#3b4a8a' })
    const livery = await new LiveryResolver(db).effective(acme)
    assert.equal(livery.source, 'repo')
    assert.equal(livery.accent, '#8a5a2b')
    assert.equal(livery.accentDark, '#d9a46c')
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

  it('refuses a paper with too little contrast for the muted text with 422 and the ratio (FR-13)', async () => {
    await store.setMembership(acme.id, CY.id, 'owner')
    const response = await put(CY, { ...ACME_LIVERY, paper: '#cccccc' })
    assert.equal(response.status, 422)
    const { errors } = (await response.json()) as {
      errors: { source: { pointer: string }; detail: string }[]
    }
    assert.deepEqual(
      errors.map(e => [e.source.pointer, e.detail]),
      [
        [
          '/data/attributes/paper',
          'The paper has 4.2:1 with the muted text #5b5b5b. Use 4.5:1 or more.',
        ],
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
    for (const name of ['Acme\u0000Labs', '\u202eAcme', 'Ac\u200bme', 'Acme\u0085', '\ufeffAcme'])
      assert.deepEqual(await pointers({ ...ACME_LIVERY, name }), ['/data/attributes/name'], name)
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

const LOGO_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M0 0h32v32H0z"/></svg>'

/** A PNG of `size` bytes with an IHDR chunk of 32 x 32 pixels. */
function pngOf(size: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(size)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  new DataView(bytes.buffer).setUint32(16, 32)
  new DataView(bytes.buffer).setUint32(20, 32)
  return bytes
}

const putLogo = (user: KbUser | null, body: BodyInit, type: string) =>
  call('/api/orgs/acme-labs/livery/logo', user, {
    method: 'PUT',
    headers: { 'content-type': type },
    body,
  })

describe('the logo (FR-14, NFR-5, NFR-6)', () => {
  beforeEach(async () => {
    await repoLivery('Acme-Labs/handbook', { name: 'Acme Handbook', accent: '#8a5a2b' })
    await store.setMembership(acme.id, CY.id, 'owner')
  })

  it('lets an owner upload a PNG, and gives the team a livery from the effective one', async () => {
    const png = pngOf(40 * 1024)
    const response = await putLogo(CY, png, 'image/png')
    assert.equal(response.status, 200)
    const attributes = await attributesOf(response)
    const hash = createHash('sha256').update(png).digest('hex')
    assert.equal(attributes['logoUrl'], `/api/orgs/acme-labs/livery/logo/${hash}`)
    assert.equal(attributes['source'], 'team')
    assert.equal(attributes['name'], 'Acme Handbook', 'the team livery comes from the repo')
    assert.equal(attributes['accent'], '#8a5a2b')
    const logo = await call(String(attributes['logoUrl']), null)
    assert.equal(logo.status, 200)
    assert.equal(logo.headers.get('content-type'), 'image/png')
    assert.deepEqual(new Uint8Array(await logo.arrayBuffer()), png)
  })

  it('serves an SVG with the CSP, nosniff and a cache of one year (NFR-5, NFR-6)', async () => {
    const response = await putLogo(CY, LOGO_SVG, 'image/svg+xml; charset=utf-8')
    assert.equal(response.status, 200)
    const url = String((await attributesOf(response))['logoUrl'])
    const logo = await call(url, null)
    assert.equal(logo.status, 200)
    assert.equal(logo.headers.get('content-type'), 'image/svg+xml')
    assert.equal(
      logo.headers.get('content-security-policy'),
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    )
    assert.equal(logo.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(logo.headers.get('cache-control'), 'private, max-age=31536000, immutable')
    assert.equal(await logo.text(), LOGO_SVG)
  })

  it('makes the new team row from checked values only', async () => {
    await repoLivery('Acme-Labs/handbook', {
      name: 'Acme',
      accent: '#7fa2f0',
      accentDark: '#3b4a8a',
    })
    assert.equal((await putLogo(CY, LOGO_SVG, 'image/svg+xml')).status, 200)
    const row = await new LiveryStore(db).get(acme.id)
    assert.equal(row?.name, 'Acme')
    assert.equal(row?.accent, '#8a5a2b')
    assert.equal(row?.accentDark, '#d9a46c')
  })

  it('does not give the logo of one team at the URL of another team', async () => {
    const url = String(
      (await attributesOf(await putLogo(CY, LOGO_SVG, 'image/svg+xml')))['logoUrl'],
    )
    const globex = await store.upsertInstalled({
      ...ACME,
      installationId: 602,
      accountId: 9102,
      account: 'Globex',
    })
    await store.setRepos(globex.id, [{ repo: 'Globex/site', repoId: 9, private: false }])
    assert.equal((await call(url, null)).status, 200)
    const hash = url.split('/').at(-1)
    assert.equal((await call(`/api/orgs/globex/livery/logo/${hash}`, null)).status, 404)
    assert.equal((await call(`/api/livery/logo/${hash}`, null)).status, 404)
  })

  it('keeps the logo when the owner saves the livery again', async () => {
    const url = (await attributesOf(await putLogo(CY, LOGO_SVG, 'image/svg+xml')))['logoUrl']
    const saved = await attributesOf(await put(CY, ACME_LIVERY))
    assert.equal(saved['logoUrl'], url)
    assert.equal(saved['accent'], ACME_LIVERY.accent)
  })

  it('refuses an unsafe SVG with 422 and a message, and stores nothing', async () => {
    const response = await putLogo(
      CY,
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      'image/svg+xml',
    )
    assert.equal(response.status, 422)
    const { errors } = (await response.json()) as { errors: { detail: string }[] }
    assert.equal(errors[0]?.detail, 'The SVG has a script element. Remove it and upload again.')
    assert.equal(await new LiveryStore(db).get(acme.id), null)
  })

  it('refuses a large file with 413, and a JPEG or bad bytes with 415', async () => {
    const big = new Uint8Array(300 * 1024)
    big.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const large = await putLogo(CY, big, 'image/png')
    assert.equal(large.status, 413)
    const { errors } = (await large.json()) as { errors: { detail: string }[] }
    assert.equal(errors[0]?.detail, 'Use a file of 256 KB or less.')
    // A body with no length: the server stops at the limit while it reads.
    const stream = new ReadableStream({
      start(controller) {
        for (let i = 0; i < 5; i++) controller.enqueue(big.subarray(i * 61440, (i + 1) * 61440))
        controller.close()
      },
    })
    const chunked = await call('/api/orgs/acme-labs/livery/logo', CY, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: stream,
      duplex: 'half',
    } as RequestInit)
    assert.equal(chunked.status, 413)
    assert.equal((await putLogo(CY, new Uint8Array([0xff, 0xd8, 0xff]), 'image/jpeg')).status, 415)
    assert.equal((await putLogo(CY, LOGO_SVG, 'image/png')).status, 415)
    assert.equal(await new LiveryStore(db).get(acme.id), null)
  })

  it('refuses the logo routes to an editor, a member and a reader who is not signed in', async () => {
    for (const role of ['editor', 'member'] as const) {
      await store.setMembership(acme.id, CY.id, role)
      kb.tenants.forget('acme-labs')
      assert.equal((await putLogo(CY, LOGO_SVG, 'image/svg+xml')).status, 403, role)
      assert.equal(
        (await call('/api/orgs/acme-labs/livery/logo', CY, { method: 'DELETE' })).status,
        403,
      )
    }
    assert.equal((await putLogo(null, LOGO_SVG, 'image/svg+xml')).status, 403)
    assert.equal(await new LiveryStore(db).get(acme.id), null)
  })

  it('lets an owner delete the logo, and then its URL is not found', async () => {
    const url = String(
      (await attributesOf(await putLogo(CY, LOGO_SVG, 'image/svg+xml')))['logoUrl'],
    )
    const response = await call('/api/orgs/acme-labs/livery/logo', CY, { method: 'DELETE' })
    assert.equal(response.status, 200)
    const attributes = await attributesOf(response)
    assert.equal(attributes['logoUrl'], null)
    assert.equal(attributes['source'], 'team', 'the team livery stays')
    assert.equal((await call(url, null)).status, 404)
  })

  it('gives 404 for a bad hash, a hash of no logo, and the logo of a hidden team', async () => {
    const url = String(
      (await attributesOf(await putLogo(CY, LOGO_SVG, 'image/svg+xml')))['logoUrl'],
    )
    assert.equal((await call('/api/orgs/acme-labs/livery/logo/..%2F..%2Findex', null)).status, 404)
    assert.equal(
      (await call(`/api/orgs/acme-labs/livery/logo/${'0'.repeat(64)}`, null)).status,
      404,
    )
    await store.setRepos(acme.id, [{ repo: 'Acme-Labs/handbook', repoId: 2, private: true }])
    kb.tenants.forget('acme-labs')
    assert.equal((await call(url, null)).status, 404)
    assert.equal((await call(url, CY)).status, 200)
  })
})
