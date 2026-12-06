// A fake GitHub for the tests: the REST routes of the publish and the OAuth routes of the
// sign-in, as a `fetch` function. It keeps the repos, branches, files and pull requests in memory.
import { createHash } from 'node:crypto'
import { blobSha } from '../src/github.ts'

interface Repo {
  defaultBranch: string
  branches: Map<string, Map<string, Uint8Array>>
}

export interface FakePull {
  repo: string
  number: number
  head: string
  base: string
  title: string
  body: string
  state: 'open' | 'closed'
  merged: boolean
}

export interface FakeUser {
  id: number
  login: string
  name: string | null
  avatar_url: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export class FakeGitHub {
  readonly token = 'ghp_fake_token'
  readonly repos = new Map<string, Repo>()
  readonly pulls: FakePull[] = []
  /** Each call, as `METHOD path`. */
  readonly calls: string[] = []
  /** OAuth: each code gives an access token, and each access token a user. */
  readonly codes = new Map<string, string>()
  readonly users = new Map<string, FakeUser>()
  /** Routes that answer with this status, as `METHOD /path`. */
  readonly failures = new Map<string, number>()

  addRepo(name: string, files: Record<string, string> = {}, defaultBranch = 'main'): void {
    const main = new Map(Object.entries(files).map(([path, text]) => [path, encoder.encode(text)]))
    this.repos.set(name, { defaultBranch, branches: new Map([[defaultBranch, main]]) })
  }

  branch(repo: string, branch: string): Map<string, Uint8Array> {
    const found = this.repos.get(repo)?.branches.get(branch)
    if (!found) throw new Error(`no branch ${repo}@${branch}`)
    return found
  }

  fileText(repo: string, branch: string, path: string): string | null {
    const bytes = this.repos.get(repo)?.branches.get(branch)?.get(path)
    return bytes ? decoder.decode(bytes) : null
  }

  setFile(repo: string, branch: string, path: string, text: string | null): void {
    if (text === null) this.branch(repo, branch).delete(path)
    else this.branch(repo, branch).set(path, encoder.encode(text))
  }

  /** Merges a pull request: the files of the head go to the base. */
  merge(repo: string, number: number): void {
    const pull = this.pulls.find(p => p.repo === repo && p.number === number)
    if (!pull) throw new Error(`no pull ${number}`)
    const base = this.branch(repo, pull.base)
    for (const [path, bytes] of this.branch(repo, pull.head)) base.set(path, bytes)
    pull.state = 'closed'
    pull.merged = true
  }

  close(repo: string, number: number): void {
    const pull = this.pulls.find(p => p.repo === repo && p.number === number)
    if (pull) pull.state = 'closed'
  }

  #sha(repo: string, branch: string): string {
    const files = [...this.branch(repo, branch)].sort(([a], [b]) => a.localeCompare(b))
    const hash = createHash('sha1').update(`${repo}@${branch}`)
    for (const [path, bytes] of files) hash.update(path).update(bytes)
    return hash.digest('hex')
  }

  #pullJson(p: FakePull) {
    return {
      number: p.number,
      html_url: `https://github.com/${p.repo}/pull/${p.number}`,
      state: p.state,
      merged: p.merged,
    }
  }

  readonly fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    const method = (init?.method ?? 'GET').toUpperCase()
    const headers = new Headers(init?.headers)
    const text = typeof init?.body === 'string' ? init.body : ''
    const body = text ? (JSON.parse(text) as Record<string, unknown>) : {}
    this.calls.push(`${method} ${url.pathname}`)
    const failure = this.failures.get(`${method} ${url.pathname}`)
    if (failure) return Response.json({ message: 'Fake failure' }, { status: failure })

    if (
      url.host === 'github.com' &&
      url.pathname === '/login/oauth/access_token' &&
      method === 'POST'
    ) {
      const token = this.codes.get(String(body['code']))
      return token
        ? Response.json({ access_token: token, token_type: 'bearer' })
        : Response.json({ error: 'bad_verification_code' })
    }
    if (url.host !== 'api.github.com') return new Response('no host', { status: 404 })
    const auth = headers.get('authorization') ?? ''
    if (url.pathname === '/user') {
      const user = this.users.get(auth.replace(/^Bearer /, ''))
      return user
        ? Response.json(user)
        : Response.json({ message: 'Bad credentials' }, { status: 401 })
    }
    if (auth !== `Bearer ${this.token}`)
      return Response.json({ message: 'Bad credentials' }, { status: 401 })

    const match = /^\/repos\/([^/]+\/[^/]+)(\/.*)?$/.exec(url.pathname)
    const repoName = match?.[1] ?? ''
    const repo = this.repos.get(repoName)
    if (!repo) return Response.json({ message: 'Not Found' }, { status: 404 })
    const rest = match?.[2] ?? ''

    if (rest === '' && method === 'GET')
      return Response.json({ full_name: repoName, default_branch: repo.defaultBranch })

    const ref = /^\/git\/ref\/heads\/(.+)$/.exec(rest)
    if (ref && method === 'GET') {
      const branch = decodeURIComponent(ref[1] ?? '')
      if (!repo.branches.has(branch))
        return Response.json({ message: 'Not Found' }, { status: 404 })
      return Response.json({
        ref: `refs/heads/${branch}`,
        object: { sha: this.#sha(repoName, branch) },
      })
    }

    if (rest === '/git/refs' && method === 'POST') {
      const name = String(body['ref']).replace(/^refs\/heads\//, '')
      if (repo.branches.has(name))
        return Response.json({ message: 'Reference already exists' }, { status: 422 })
      const from = [...repo.branches.keys()].find(b => this.#sha(repoName, b) === body['sha'])
      if (!from) return Response.json({ message: 'Object does not exist' }, { status: 422 })
      repo.branches.set(name, new Map(this.branch(repoName, from)))
      return Response.json({ ref: body['ref'] }, { status: 201 })
    }

    const contents = /^\/contents\/(.+)$/.exec(rest)
    if (contents) {
      const path = contents[1]?.split('/').map(decodeURIComponent).join('/') ?? ''
      if (method === 'GET') {
        const branch = url.searchParams.get('ref') ?? repo.defaultBranch
        const bytes = repo.branches.get(branch)?.get(path)
        if (!bytes) return Response.json({ message: 'Not Found' }, { status: 404 })
        if (headers.get('accept') !== 'application/vnd.github.raw+json')
          throw new Error('the fake gives raw files only')
        return new Response(bytes.slice())
      }
      if (method === 'PUT') {
        const branch = String(body['branch'])
        const files = repo.branches.get(branch)
        if (!files) return Response.json({ message: 'Branch not found' }, { status: 404 })
        const old = files.get(path)
        if (old && body['sha'] !== blobSha(old))
          return Response.json({ message: 'sha does not match' }, { status: 409 })
        if (!old && body['sha'] !== undefined)
          return Response.json({ message: 'no file for sha' }, { status: 422 })
        files.set(path, new Uint8Array(Buffer.from(String(body['content']), 'base64')))
        return Response.json({ content: { path } }, { status: old ? 200 : 201 })
      }
    }

    if (rest === '/pulls' && method === 'POST') {
      const pull: FakePull = {
        repo: repoName,
        number: this.pulls.length + 1,
        head: String(body['head']),
        base: String(body['base']),
        title: String(body['title']),
        body: String(body['body']),
        state: 'open',
        merged: false,
      }
      if (!repo.branches.has(pull.head))
        return Response.json({ message: 'No head' }, { status: 422 })
      this.pulls.push(pull)
      return Response.json(this.#pullJson(pull), { status: 201 })
    }

    const pullRoute = /^\/pulls\/(\d+)$/.exec(rest)
    if (pullRoute && method === 'GET') {
      const pull = this.pulls.find(p => p.repo === repoName && p.number === Number(pullRoute[1]))
      return pull
        ? Response.json(this.#pullJson(pull))
        : Response.json({ message: 'Not Found' }, { status: 404 })
    }

    return Response.json({ message: `No fake route ${method} ${url.pathname}` }, { status: 404 })
  }) as typeof fetch
}
