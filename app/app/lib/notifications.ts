// The text of a notification (CONTRACT.md "Notifications"): who did what, on which page or note.
import type { NotificationItem } from '@dovetail-ts/notifications'
import type { Store } from '@warp-drive/core'
import type { CommentThread, Document, User } from 'kb/generated/schemas'

interface Titles {
  pageTitle(id: string): string
}

const VERBS: Record<string, string> = {
  commented: 'commented on',
  replied: 'replied on',
  resolved: 'resolved a thread on',
}

/** `Ana replied on Codegen from one contract`. */
export function describeNotification(item: NotificationItem, store: Store, kb: Titles): string {
  const actor = store.peekRecord<User>({ type: 'user', id: item.actor.id })
  // The user record wins. Else the name that the server put in the notification, because the
  // store has no user record for an actor who is not on the page that is open.
  const attributes = item.resource.attributes ?? {}
  const who =
    actor?.name ||
    actor?.login ||
    text(attributes['actorName']) ||
    text(attributes['actorLogin']) ||
    'Someone'
  const verb = VERBS[item.verb] ?? item.verb
  const { type, id } = item.target
  // The server gives the title of the page or of the note (`attributes.title`).
  let what = text(attributes['title'])
  if (!what && type === 'comment-thread') {
    const page =
      text(attributes['page']) ||
      store.peekRecord<CommentThread>({ type: 'comment-thread', id })?.page
    what = page ? kb.pageTitle(page) : 'a page'
  } else if (!what && type === 'document') {
    const note = store.peekRecord<Document>({ type: 'document', id })
    what = note?.title || 'a note'
  }
  return `${who} ${verb} ${what || `${type} ${id}`}`
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

/**
 * The app URL of the target of a notification, or null. The server names the team of the target
 * (`attributes.org`); `org` is the team for a notification that does not name one.
 */
export function notificationUrl(item: NotificationItem, store: Store, org: string): string | null {
  const { type, id } = item.target
  const team = encodeURIComponent(text(item.resource.attributes?.['org']) || org)
  if (type === 'document') return `/${team}/notes/${encodeURIComponent(id)}`
  if (type === 'comment-thread') {
    const page = item.resource.attributes?.['page']
    const thread = store.peekRecord<CommentThread>({ type: 'comment-thread', id })
    const pageId = typeof page === 'string' ? page : thread?.page
    return pageId ? `/${team}/p/${pageId}?thread=${encodeURIComponent(id)}` : null
  }
  return null
}
