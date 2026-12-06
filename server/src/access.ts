// Who can read and write in a tenant (CONTRACT.md, "Identity and sign-in" and "Dovetail rooms").
// A request first gets the grant of its user in the tenant: a role, or none. The rules below then
// decide from the grant. The configured tenant gives its roles from KB_EDITORS (`Access`), and an
// installed tenant from its memberships (tenants.ts).
import type { KbUser } from './types.ts'

export const ROLES = ['owner', 'editor', 'member'] as const
export type Role = (typeof ROLES)[number]

/** The rights of one user (or nobody) in one tenant. */
export interface Grant {
  role: Role | null
  /** The index and the pages, with no sign-in. */
  publicRead: boolean
  /** The comments and the notes, for each signed-in user (KB_PUBLIC_COMMENTS). */
  publicComments: boolean
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value)

/** `kb`, `page:<page id>` or `doc:<uuid>`: a room of a tenant, with no tenant prefix. */
export function isKbRoom(room: string): boolean {
  if (room === 'kb') return true
  if (room.startsWith('page:')) return room.length > 'page:'.length
  if (room.startsWith('doc:')) return isUuid(room.slice('doc:'.length))
  return false
}

/** Can write notes, publish, and write in each room: an owner or an editor. */
export const isEditor = (user: KbUser | null, grant: Grant): boolean =>
  user !== null && (grant.role === 'owner' || grant.role === 'editor')

/** Can read the comments and the notes: a role, or each signed-in user with public comments. */
export const canRead = (user: KbUser | null, grant: Grant): boolean =>
  user !== null && (grant.role !== null || grant.publicComments)

/** Can read the index and the pages. */
export const canReadPages = (user: KbUser | null, grant: Grant): boolean =>
  grant.publicRead || (user !== null && grant.role !== null)

/**
 * The `authorize` rule of a room of the tenant (no prefix). An editor joins and writes each room.
 * A member joins each room and writes in `page:` rooms (the comments). With public comments, a
 * signed-in user joins `kb` and the `page:` rooms.
 */
export function authorizeRoom(
  user: KbUser | null,
  grant: Grant,
  room: string,
  action: 'join' | 'write',
): boolean {
  if (!user || !isKbRoom(room)) return false
  if (isEditor(user, grant)) return true
  if (grant.role === 'member') return action === 'join' || room.startsWith('page:')
  return grant.publicComments && action === 'join' && (room === 'kb' || room.startsWith('page:'))
}

export interface AccessOptions {
  /** `KB_EDITORS`: GitHub logins, any case. */
  editors: ReadonlySet<string>
  /** `KB_PUBLIC_COMMENTS=1`. */
  publicComments: boolean
}

/** The grants of the configured tenant: KB_EDITORS are editors, and the pages are public. */
export class Access {
  readonly #editors: Set<string>
  readonly publicComments: boolean

  constructor(options: AccessOptions) {
    this.#editors = new Set([...options.editors].map(l => l.toLowerCase()))
    this.publicComments = options.publicComments
  }

  grant(user: KbUser | null): Grant {
    const role: Role | null =
      user !== null && this.#editors.has(user.login.toLowerCase()) ? 'editor' : null
    return { role, publicRead: true, publicComments: this.publicComments }
  }

  isEditor(user: KbUser | null): boolean {
    return isEditor(user, this.grant(user))
  }

  canRead(user: KbUser | null): boolean {
    return canRead(user, this.grant(user))
  }

  /** The `authorize` rule, with the user room. */
  authorize(user: KbUser | null, room: string, action: 'join' | 'write'): boolean {
    if (user && room === `user:${user.id}`) return true
    return authorizeRoom(user, this.grant(user), room, action)
  }
}
