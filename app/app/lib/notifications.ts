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
  const who = actor?.name || actor?.login || item.actor.id
  const verb = VERBS[item.verb] ?? item.verb
  const { type, id } = item.target
  let what = `${type} ${id}`
  if (type === 'comment-thread') {
    const thread = store.peekRecord<CommentThread>({ type: 'comment-thread', id })
    what = thread ? kb.pageTitle(thread.page) : 'a page'
  } else if (type === 'document') {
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
    const thread = store.peekRecord<CommentThread>({ type: 'comment-thread', id })
    return thread ? `/p/${thread.page}?thread=${encodeURIComponent(id)}` : null
  }
  return null
}
