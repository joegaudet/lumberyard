// The index and the page proxy: local pages without path traversal, remote pages only from the
// hosts of the index, and the cache by sha256.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { IndexSource, PageError, checkIndex } from '../src/index-source.ts'
import type { KbIndex } from '../src/index-source.ts'
import { ADR, FIXTURES, PRD, fixtureCopy } from './world.ts'

const sha = (text: string | Buffer) => createHash('sha256').update(text).digest('hex')

async function readIndex(dir: string): Promise<KbIndex> {
  return checkIndex(JSON.parse(await readFile(join(dir, 'index.json'), 'utf8')))
}

async function writeIndex(dir: string, change: (index: KbIndex) => void): Promise<void> {
  const index = await readIndex(dir)
  change(index)
  await writeFile(join(dir, 'index.json'), JSON.stringify(index, null, 2))
}

/** A fake fetch that answers from a table of URL to response, and keeps each URL it got. */
function fakeFetch(table: Record<string, () => Response>) {
  const calls: string[] = []
  const fetch = async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input)
    calls.push(url)
    const answer = table[url]
    return answer ? answer() : new Response('not found', { status: 404 })
  }
  return { fetch: fetch as typeof globalThis.fetch, calls }
}

const page = (html: string) => () => new Response(html, { headers: { 'content-type': 'text/html' } })

describe('the fixtures', () => {
  it('have the sha256 of each page in the index', async () => {
    const index = await readIndex(FIXTURES)
    for (const p of index.pages) {
      assert.equal(sha(await readFile(join(FIXTURES, p.url))), p.sha256, p.id)
    }
  })
})

describe('checkIndex', () => {
  it('refuses an index that the server cannot use', () => {
    assert.throws(() => checkIndex([]), /not an object/)
    assert.throws(() => checkIndex({ version: 2, projects: [], pages: [] }), /version 2/)
    assert.throws(() => checkIndex({ version: 1, projects: [] }), /no projects or pages/)
    assert.throws(() => checkIndex({ version: 1, projects: [{}], pages: [] }), /projects\[0\]/)
    assert.throws(() => checkIndex({ version: 1, projects: [], pages: [{ id: 'x', url: 'y' }] }), /pages\[0\]/)
  })
})

describe('IndexSource with a local index', () => {
  it('loads the index, its pages, its projects and the hosts of its URLs', async () => {
    const source = new IndexSource({ location: join(FIXTURES, 'index.json') })
    assert.deepEqual(await source.load(), [])
    assert.equal(source.index.name, 'Ember Workbench')
    assert.equal(source.page(PRD)?.title, 'Codegen from one contract')
    assert.equal(source.project('millwork')?.repo, 'joegaudet/millwork')
    assert.equal(source.page('nope'), undefined)
    assert.deepEqual([...source.hosts], ['joegaudet.com'])
  })

  it('reads a page next to index.json, with the sha256 of the index', async () => {
    const source = new IndexSource({ location: join(FIXTURES, 'index.json') })
    await source.load()
    const { html, sha256 } = await source.html(PRD)
    assert.match(html, /<h1>Codegen from one contract<\/h1>/)
    assert.equal(sha256, source.page(PRD)?.sha256)
  })

  it('gives 404 for a page that is not in the index', async () => {
    const source = new IndexSource({ location: join(FIXTURES, 'index.json') })
    await source.load()
    await assert.rejects(source.html('../../package.json'), (e: unknown) => e instanceof PageError && e.status === 404)
  })

  it('keeps a page by its sha256, and reads it again when the sha256 changes', async () => {
    const dir = await fixtureCopy()
    const source = new IndexSource({ location: join(dir, 'index.json') })
    await source.load()
    const file = join(dir, 'pages/millwork/prd/2026-11-20-codegen/index.html')
    const first = await source.html(PRD)
    await writeFile(file, first.html.replace('Codegen from one contract</h1>', 'Codegen, version 2</h1>'))
    assert.equal((await source.html(PRD)).html, first.html, 'the cache has the page of this sha256')
    const next = sha(await readFile(file))
    await writeIndex(dir, index => {
      const p = index.pages.find(x => x.id === PRD)
      if (p) p.sha256 = next
    })
    assert.deepEqual(await source.load(), [PRD], 'the reload gives the pages whose sha256 changed')
    const second = await source.html(PRD)
    assert.match(second.html, /Codegen, version 2/)
    assert.equal(second.sha256, next)
    await rm(dir, { recursive: true })
  })

  it('keeps at most cacheSize pages', async () => {
    const dir = await fixtureCopy()
    const source = new IndexSource({ location: join(dir, 'index.json'), cacheSize: 1 })
    await source.load()
    await source.html(PRD)
    await source.html(ADR)
    await rm(join(dir, 'pages/millwork/prd'), { recursive: true })
    await assert.rejects(source.html(PRD), PageError, 'the PRD left the cache')
    assert.match((await source.html(ADR)).html, /Use one contract/)
    await rm(dir, { recursive: true })
  })

  it('refuses a local URL out of the folder of index.json (path traversal)', async () => {
    const dir = await fixtureCopy()
    const outside = join(dir, '..', `outside-${Date.now()}.html`)
    await writeFile(outside, '<p>secret</p>')
    await writeIndex(dir, index => {
      const p = index.pages.find(x => x.id === PRD)
      if (p) p.url = `../${outside.split('/').at(-1)}`
    })
    const source = new IndexSource({ location: join(dir, 'index.json') })
    await source.load()
    await assert.rejects(source.html(PRD), (e: unknown) => e instanceof PageError && /not in the pages folder/.test(e.message))
    await assert.rejects(source.html(PRD), (e: unknown) => e instanceof PageError && e.status === 502)
    // KB_PAGES_ROOT can name a larger folder, for a local build that links to the checkouts.
    const wide = new IndexSource({ location: join(dir, 'index.json'), pagesRoot: join(dir, '..') })
    await wide.load()
    assert.equal((await wide.html(PRD)).html, '<p>secret</p>')
    await rm(outside)
    await rm(dir, { recursive: true })
  })

  it('refuses a symlink out of the folder, a file that is not HTML, and an encoded traversal', async () => {
    const dir = await fixtureCopy()
    const outside = join(dir, '..', `outside-${Date.now()}.html`)
    await writeFile(outside, '<p>secret</p>')
    await mkdir(join(dir, 'pages/link'), { recursive: true })
    await symlink(outside, join(dir, 'pages/link/index.html'))
    await writeFile(join(dir, 'pages/secret.txt'), 'KB_SECRET=1')
    const urls: Record<string, string> = {
      [PRD]: 'pages/link/index.html',
      [ADR]: 'pages/secret.txt',
    }
    await writeIndex(dir, index => {
      for (const p of index.pages) p.url = urls[p.id] ?? p.url
      index.pages.push({ ...index.pages[0]!, id: 'x/encoded', url: 'pages/%2e%2e/%2e%2e/etc/passwd' })
    })
    const source = new IndexSource({ location: join(dir, 'index.json') })
    await source.load()
    await assert.rejects(source.html(PRD), /not in the pages folder/)
    await assert.rejects(source.html(ADR), /not an HTML file/)
    await assert.rejects(source.html('x/encoded'), PageError)
    await rm(outside)
    await rm(dir, { recursive: true })
  })
})

describe('IndexSource with remote pages', () => {
  const html = '<main><section id="s"><h2>S</h2><p>Remote text</p></section></main>'
  const index = (pages: { id: string; url: string; sha256?: string }[], url: string | null = 'https://kb.example/knowledge-base/') => ({
    version: 1,
    name: 'W',
    url,
    changed: '',
    projects: [{ slug: 'p', repo: 'o/p', name: 'P', docs: 'https://docs.example/p/', pagesUrl: '', kb: '', problem: '', groups: [] }],
    pages: pages.map(p => ({ ...p, project: 'p', key: 'k', kind: 'prd', title: 'T', status: '', state: '', owner: '', summary: '', date: '', parent: null, group: '', sections: [], changes: [], sha256: p.sha256 ?? sha(html) })),
  })

  it('fetches a page from a host of the index', async () => {
    const { fetch, calls } = fakeFetch({
      'https://kb.example/index.json': () => Response.json(index([{ id: 'p/a', url: 'https://docs.example/p/a/index.html' }])),
      'https://docs.example/p/a/index.html': page(html),
    })
    const source = new IndexSource({ location: 'https://kb.example/index.json', fetch })
    await source.load()
    assert.deepEqual([...source.hosts].sort(), ['docs.example', 'kb.example'])
    assert.equal((await source.html('p/a')).html, html)
    assert.equal((await source.html('p/a')).html, html)
    assert.equal(calls.filter(c => c.includes('/p/a/')).length, 1, 'the second read comes from the cache')
  })

  it('reads a relative page URL against the URL of a remote index', async () => {
    const { fetch } = fakeFetch({
      'https://kb.example/kb/index.json': () => Response.json(index([{ id: 'p/a', url: 'pages/a.html' }], null)),
      'https://kb.example/kb/pages/a.html': page(html),
    })
    const source = new IndexSource({ location: 'https://kb.example/kb/index.json', fetch })
    await source.load()
    assert.equal((await source.html('p/a')).html, html)
  })

  it('follows a redirect only to a host of the index', async () => {
    const { fetch, calls } = fakeFetch({
      'https://kb.example/index.json': () =>
        Response.json(index([
          { id: 'p/a', url: 'https://docs.example/p/a/' },
          { id: 'p/b', url: 'https://docs.example/p/b/', sha256: 'other' },
        ])),
      'https://docs.example/p/a/': () => new Response(null, { status: 301, headers: { location: '/p/a/index.html' } }),
      'https://docs.example/p/a/index.html': page(html),
      'https://docs.example/p/b/': () => new Response(null, { status: 302, headers: { location: 'https://evil.example/x' } }),
    })
    const source = new IndexSource({ location: 'https://kb.example/index.json', fetch })
    await source.load()
    assert.equal((await source.html('p/a')).html, html)
    await assert.rejects(source.html('p/b'), /not in the index/)
    assert.ok(!calls.includes('https://evil.example/x'))
  })

  it('gives 502 when the source fails, and keeps the old index when a reload fails', async () => {
    let up = true
    const { fetch } = fakeFetch({
      'https://kb.example/index.json': () => (up ? Response.json(index([{ id: 'p/a', url: 'https://docs.example/gone' }])) : new Response('', { status: 500 })),
    })
    const source = new IndexSource({ location: 'https://kb.example/index.json', fetch })
    await source.load()
    await assert.rejects(source.html('p/a'), (e: unknown) => e instanceof PageError && e.status === 502)
    up = false
    await assert.rejects(source.load(), /500/)
    assert.ok(source.page('p/a'))
  })
})
