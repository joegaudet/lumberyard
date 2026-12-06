// The Lumberyard GitHub App (ADR-0003): the app JWT, the install tokens, the installs of a person,
// and the role of a person in the account of an install. `fetch` is given, so the tests use a
// fake GitHub. An error never has a token or the key.
import { createPrivateKey, sign } from 'node:crypto'
import type { KeyObject } from 'node:crypto'
import type { Role } from './access.ts'
import { GitHubError } from './github.ts'
import type { Tenant, TenantRepo } from './tenants.ts'

export interface GitHubAppOptions {
  /** `GITHUB_APP_ID`. */
  appId: string
  /** `GITHUB_APP_PRIVATE_KEY`: the PEM key. `\n` in one line is a new line. */
  privateKey: string
  /** `GITHUB_APP_SLUG`: the name of the app in its URL, for the install link. */
  slug: string | null
  fetch?: typeof fetch
  api?: string
  now?: () => number
}

/** A person of GitHub: the numeric id and the login. */
export interface GitHubPerson {
  githubId: number
  login: string
}

/** The repos that the role check reads at most, so one check makes a known number of calls. */
export const MAX_ROLE_REPOS = 50

/** The largest file that `contents` gives. */
export const MAX_CONTENTS_BYTES = 20 * 1024 * 1024

const b64url = (data: string | Buffer) => Buffer.from(data).toString('base64url')
const segment = (value: string) => encodeURIComponent(value)
const repoPath = (repo: string) => repo.split('/').map(segment).join('/')

export class GitHubApp {
  readonly appId: string
  readonly slug: string | null
  readonly #key: KeyObject
  readonly #fetch: typeof fetch
  readonly #api: string
  readonly #now: () => number
  readonly #tokens = new Map<number, { token: string; expires: number }>()

  constructor(options: GitHubAppOptions) {
    this.appId = options.appId
    this.slug = options.slug
    this.#key = createPrivateKey(options.privateKey.replace(/\\n/g, '\n'))
    this.#fetch = options.fetch ?? fetch
    this.#api = options.api ?? 'https://api.github.com'
    this.#now = options.now ?? Date.now
  }

  /** The link that installs the app on an account, or null with no slug. */
  get installUrl(): string | null {
    return this.slug ? `https://github.com/apps/${segment(this.slug)}/installations/new` : null
  }

  /** The JWT of the app (RS256), for 9 minutes. GitHub takes 10 minutes at most. */
  jwt(): string {
    const now = Math.floor(this.#now() / 1000)
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
    // One minute back, for a clock of GitHub that is a little behind.
    const body = b64url(JSON.stringify({ iat: now - 60, exp: now + 540, iss: this.appId }))
    const signature = sign('sha256', Buffer.from(`${head}.${body}`), this.#key)
    return `${head}.${body}.${b64url(signature)}`
  }

  #request(
    method: string,
    route: string,
    token: string,
    accept = 'application/vnd.github+json',
    redirect: RequestRedirect = 'follow',
  ): Promise<Response> {
    return this.#fetch(`${this.#api}${route}`, {
      method,
      redirect,
      headers: {
        accept,
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        'user-agent': 'lumberyard',
      },
    })
  }

  async #json(response: Response, what: string): Promise<Record<string, unknown>> {
    if (!response.ok)
      throw new GitHubError(response.status, `GitHub refused ${what} (${response.status}).`)
    const data: unknown = await response.json().catch(() => null)
    if (typeof data !== 'object' || data === null)
      throw new GitHubError(502, `GitHub gave no ${what}.`)
    return data as Record<string, unknown>
  }

  /** A token of an install, for one hour. The app keeps it until 5 minutes before its end. */
  async installationToken(installationId: number): Promise<string> {
    const cached = this.#tokens.get(installationId)
    if (cached && cached.expires - 5 * 60_000 > this.#now()) return cached.token
    const response = await this.#request(
      'POST',
      `/app/installations/${installationId}/access_tokens`,
      this.jwt(),
    )
    const data = await this.#json(response, 'an install token')
    const token = data['token']
    if (typeof token !== 'string') throw new GitHubError(502, 'GitHub gave no install token.')
    const at = typeof data['expires_at'] === 'string' ? Date.parse(data['expires_at']) : NaN
    this.#tokens.set(installationId, {
      token,
      expires: Number.isFinite(at) ? at : this.#now() + 3_600_000,
    })
    return token
  }

  /**
   * The commit SHA of a ref of a repo (default: the head of the default branch), or null for an
   * empty repo (409). A repo that the install cannot see gives a 404 GitHubError.
   */
  async commitOf(installationId: number, repo: string, ref = 'HEAD'): Promise<string | null> {
    const response = await this.#request(
      'GET',
      `/repos/${repoPath(repo)}/commits/${segment(ref)}`,
      await this.installationToken(installationId),
      'application/vnd.github.sha',
    )
    if (response.status === 409) return null
    if (!response.ok)
      throw new GitHubError(response.status, `GitHub refused the commit (${response.status}).`)
    const sha = (await response.text()).trim()
    if (!/^[0-9a-f]{40,64}$/.test(sha)) throw new GitHubError(502, 'GitHub gave no commit.')
    return sha
  }

  /** The bytes of a file of a repo at a commit, or null when there is no such file. */
  async contents(
    installationId: number,
    repo: string,
    path: string,
    ref: string,
  ): Promise<Uint8Array | null> {
    const file = path.split('/').map(segment).join('/')
    const response = await this.#request(
      'GET',
      `/repos/${repoPath(repo)}/contents/${file}?ref=${segment(ref)}`,
      await this.installationToken(installationId),
      'application/vnd.github.raw',
    )
    if (response.status === 404) return null
    if (!response.ok)
      throw new GitHubError(response.status, `GitHub refused a file (${response.status}).`)
    const bytes = new Uint8Array(await response.arrayBuffer())
    if (bytes.length > MAX_CONTENTS_BYTES) throw new GitHubError(502, 'The file is too large.')
    return bytes
  }

  /**
   * The tarball of a repo at a commit: a gzip stream. GitHub answers with a redirect to a
   * download URL that has its own token, so the next request has no token of the app.
   */
  async tarball(
    installationId: number,
    repo: string,
    ref: string,
  ): Promise<ReadableStream<Uint8Array>> {
    let response = await this.#request(
      'GET',
      `/repos/${repoPath(repo)}/tarball/${segment(ref)}`,
      await this.installationToken(installationId),
      'application/vnd.github+json',
      'manual',
    )
    for (let hop = 0; hop < 3; hop++) {
      const location = response.headers.get('location')
      if (response.status < 300 || response.status >= 400 || !location) break
      const next = new URL(location, this.#api)
      if (next.protocol !== 'https:' && next.protocol !== 'http:')
        throw new GitHubError(502, 'GitHub gave a bad tarball link.')
      await response.body?.cancel()
      response = await this.#fetch(next, {
        redirect: 'manual',
        headers: { 'user-agent': 'lumberyard' },
      })
    }
    if (!response.ok || !response.body)
      throw new GitHubError(response.status, `GitHub refused the tarball (${response.status}).`)
    return response.body
  }

  /** The ids of the installs of the app that a person can see, with the token of the sign-in. */
  async installationsOf(userToken: string): Promise<number[]> {
    const ids: number[] = []
    for (let page = 1; page <= 10; page++) {
      const response = await this.#request(
        'GET',
        `/user/installations?per_page=100&page=${page}`,
        userToken,
      )
      const data = await this.#json(response, 'the installs of the user')
      const list = Array.isArray(data['installations']) ? data['installations'] : []
      for (const item of list) {
        const id = (item as Record<string, unknown> | null)?.['id']
        if (typeof id === 'number') ids.push(id)
      }
      if (list.length < 100) break
    }
    return ids
  }

  /**
   * The role of a person in the account of an install (PRD FR-2): `owner` for an admin of the
   * organization or for the account of a person; `editor` with push on a repo of the install;
   * `member` for a member of the organization or a reader of a private repo. Null: no role.
   */
  async roleOf(tenant: Tenant, repos: TenantRepo[], person: GitHubPerson): Promise<Role | null> {
    if (tenant.installationId === null) return null
    if (tenant.accountType === 'User' && tenant.accountId === person.githubId) return 'owner'
    const token = await this.installationToken(tenant.installationId)
    let member = false
    if (tenant.accountType === 'Organization') {
      const response = await this.#request(
        'GET',
        `/orgs/${segment(tenant.account)}/memberships/${segment(person.login)}`,
        token,
      )
      if (response.status !== 404) {
        const membership = await this.#json(response, 'the membership')
        if (membership['state'] === 'active') {
          if (membership['role'] === 'admin') return 'owner'
          member = true
        }
      }
    }
    for (const repo of repos.slice(0, MAX_ROLE_REPOS)) {
      const response = await this.#request(
        'GET',
        `/repos/${repoPath(repo.repo)}/collaborators/${segment(person.login)}/permission`,
        token,
      )
      if (response.status === 404) continue
      const permission = (await this.#json(response, 'the permission'))['permission']
      if (permission === 'admin' || permission === 'maintain' || permission === 'write')
        return 'editor'
      // Each person can read a public repo, so only a private repo makes a member.
      if ((permission === 'read' || permission === 'triage') && repo.private) member = true
    }
    return member ? 'member' : null
  }
}
