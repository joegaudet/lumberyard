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
  // The notification names the actor by id only: the name comes from the store.
  const who = actor?.name || actor?.login || 'Someone'
  const verb = VERBS[item.verb] ?? item.verb
  const { type, id } = item.target
  // The server gives the title of the page or of the note (`attributes.title`).
  const title = item.resource.attributes?.['title']
  let what = typeof title === 'string' && title ? title : `${type} ${id}`
  if (type === 'comment-thread' && what === `${type} ${id}`) {
    const thread = store.peekRecord<CommentThread>({ type: 'comment-thread', id })
    what = thread?.page ? kb.pageTitle(thread.page) : 'a page'
  } else if (type === 'document' && what === `${type} ${id}`) {
    const note = store.peekRecord<Document>({ type: 'document', id })
    what = note?.title ?? 'a note'
  }
  return `${who} ${verb} ${what}`
}

/** The app URL of the target of a notification, or null. */
export function notificationUrl(item: NotificationItem, store: Store): string | null {
  const { type, id } = item.target
  if (type === 'document') return `/notes/${encodeURIComponent(id)}`
  if (type === 'comment-thread') {
    const page = item.resource.attributes?.['page']
    const thread = store.peekRecord<CommentThread>({ type: 'comment-thread', id })
    const pageId = typeof page === 'string' ? page : thread?.page
    return pageId ? `/p/${pageId}?thread=${encodeURIComponent(id)}` : null
  }
  return null
}
