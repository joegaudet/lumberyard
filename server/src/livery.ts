// The livery of a team (PRD Re-skin and Team Livery, FR-10 to FR-15). The effective livery is
// the team livery, else the livery of the first repo of the team by name that has one, else the
// Lumberyard default (FR-11).
import { tenantDb } from './db.ts'
import type { Db } from './db.ts'
import type { Resource } from '@dovetail-ts/protocol'
import type { RepoLivery } from './repo-index.ts'
import type { Tenant } from './tenants.ts'

/** The colours of the Lumberyard livery. */
export const DEFAULT_LIVERY = {
  name: 'Lumberyard',
  accent: '#8a5a2b',
  accentDark: '#d9a46c',
  paper: '#f4f3f0',
} as const

/** The livery that an owner saved for the team: a row of `tenant_livery`. */
export interface TeamLivery {
  name: string
  mark: string
  accent: string
  accentDark: string
  paper: string
  /** The SHA-256 of the logo, in hex, or null for no logo. */
  logoHash: string | null
}

/** The livery that the app shows, and where it comes from. */
export interface Livery extends TeamLivery {
  source: 'team' | 'repo' | 'default'
  /** The repo of a `repo` livery, as `owner/name`. */
  sourceRepo: string | null
}

/** Reads the team livery. Before the table exists (WI-8), the resolver has none. */
export interface LiveryReader {
  get(tenantId: string): Promise<TeamLivery | null>
}

/** One to three capital letters or digits from a name: the first letters of its words. */
export function markOf(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
  const [first, second] = words
  if (!first) return 'LY'
  return (second ? `${first[0]}${second[0]}` : first.slice(0, 2)).toUpperCase()
}

export class LiveryResolver {
  readonly #db: Db
  readonly #store: LiveryReader | undefined

  /** `db` is the shared database as the system: the repos of a tenant are in it. */
  constructor(db: Db, store?: LiveryReader) {
    this.#db = db
    this.#store = store
  }

  async effective(tenant: Tenant): Promise<Livery> {
    const team = await this.#store?.get(tenant.id)
    if (team) return { ...team, source: 'team', sourceRepo: null }
    const { rows } = await tenantDb(this.#db, tenant.id).query<{
      repo: string
      livery: RepoLivery | null
    }>(
      `select repo, built->'livery' as livery from tenant_repos
       where jsonb_typeof(built->'livery') = 'object' order by repo`,
    )
    const first = rows[0]
    if (!first?.livery)
      return {
        ...DEFAULT_LIVERY,
        mark: markOf(tenant.account),
        logoHash: null,
        source: 'default',
        sourceRepo: null,
      }
    const repo = first.livery
    const name = repo.name ?? tenant.account
    return {
      name,
      mark: markOf(name),
      accent: repo.accent ?? DEFAULT_LIVERY.accent,
      accentDark: repo.accentDark ?? DEFAULT_LIVERY.accentDark,
      paper: DEFAULT_LIVERY.paper,
      // shortcut: the logo of a repo is a path in the repo, and the server does not serve it
      // yet. Serve it through LogoCheck when the teams ask for it.
      logoHash: null,
      source: 'repo',
      sourceRepo: first.repo,
    }
  }
}

/** The JSON:API resource of a livery. `base` is `/api/orgs/<org>` or `/api`. */
export function liveryResource(slug: string, livery: Livery, base: string): Resource {
  const { logoHash, ...rest } = livery
  return {
    type: 'livery',
    id: slug,
    attributes: { ...rest, logoUrl: logoHash ? `${base}/livery/logo/${logoHash}` : null },
  }
}
