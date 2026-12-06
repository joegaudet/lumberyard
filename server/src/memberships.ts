// The roles of the people in the installed tenants (PRD FR-2). The memberships table keeps the
// role of a person and the time of its check. With the GitHub App set up, a role older than
// CHECK_MS comes from GitHub again, and a person with no role is checked once each CHECK_MS. The
// sign-in reads the installs that the person can see, so the tenant menu lists them at once.
import type { Role } from './access.ts'
import type { GitHubApp } from './github-app.ts'
import type { Tenant, TenantStore } from './tenants.ts'
import type { KbUser } from './types.ts'

/** The time that a role stays good before the next check with GitHub. */
export const CHECK_MS = 10 * 60 * 1000

/** The numeric GitHub id of a user (`gh:<id>`), or null for a dev user or an agent. */
export function githubIdOf(user: KbUser): number | null {
  const match = /^gh:(\d+)$/.exec(user.id)
  return match ? Number(match[1]) : null
}

export interface MembershipsOptions {
  store: TenantStore
  /** Null: the roles come from the table only (dev runs and tests). */
  app: GitHubApp | null
  now?: () => number
  onError: (error: unknown) => void
}

export class Memberships {
  readonly #o: MembershipsOptions
  readonly #now: () => number
  /** The last check that found no role: `<tenant id> <user id>` to the time. */
  readonly #none = new Map<string, number>()

  constructor(options: MembershipsOptions) {
    this.#o = options
    this.#now = options.now ?? Date.now
  }

  /** The role of a user in an installed tenant. A failed check keeps the role of the table. */
  async role(tenant: Tenant, user: KbUser, force = false): Promise<Role | null> {
    const { store, app, onError } = this.#o
    const row = await store.membership(tenant.id, user.id)
    const githubId = githubIdOf(user)
    if (!app || tenant.kind !== 'installed' || tenant.installationId === null || githubId === null)
      return row?.role ?? null
    const now = this.#now()
    const key = `${tenant.id} ${user.id}`
    if (!force) {
      if (row && now - Date.parse(row.checkedAt) < CHECK_MS) return row.role
      const none = this.#none.get(key)
      if (!row && none !== undefined && now - none < CHECK_MS) return null
    }
    try {
      const role = await app.roleOf(tenant, await store.repos(tenant.id), {
        githubId,
        login: user.login,
      })
      if (role) {
        await store.setMembership(tenant.id, user.id, role)
        this.#none.delete(key)
      } else {
        await store.removeMembership(tenant.id, user.id)
        this.#none.set(key, now)
      }
      return role
    } catch (error) {
      onError(error)
      return row?.role ?? null
    }
  }

  /**
   * At the sign-in: the role in each installed tenant that the person can see on GitHub. A
   * membership of a tenant that the person cannot see any more goes.
   */
  async signIn(user: KbUser, userToken: string): Promise<void> {
    const { store, app } = this.#o
    if (!app || githubIdOf(user) === null) return
    const seen = new Set<string>()
    for (const id of await app.installationsOf(userToken)) {
      const tenant = await store.byInstallation(id)
      if (!tenant || tenant.kind !== 'installed' || tenant.state !== 'active') continue
      seen.add(tenant.id)
      await this.role(tenant, user, true)
    }
    for (const m of await store.memberships(user.id))
      if (m.tenant.kind === 'installed' && !seen.has(m.tenant.id))
        await store.removeMembership(m.tenant.id, user.id)
  }
}
