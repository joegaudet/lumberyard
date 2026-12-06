// The records of the store (CONTRACT.md "Records") and the store ops that change them. A write is
// a Dovetail `write` of a `StoreOp`; the client makes the ids (UUID v4), and the server sets the
// author and the times. The ops below carry the author too, so the optimistic record shows it
// at once; the server sets it again.
import type { Store } from '@warp-drive/core'
import type { StoreOp } from '@dovetail-ts/protocol'
import type { Comment, CommentThread, Document, User } from 'kb/generated/schemas'
import type { AnchorData } from './anchor.ts'
import type { KbUser } from 'kb/services/session'

export type { Comment, CommentThread, Document, User }

/** The store service of the app (`useRecommendedStore`). */
export type StoreService = Store

/** The page room of a page: the threads, the comments and the users of the page. */
export const pageRoom = (pageId: string) => `page:${pageId}`
/** The room of a note: the document, its comment events, and the Yjs body. */
export const docRoom = (documentId: string) => `doc:${documentId}`
/** The room of the lists: each document and each thread. */
export const KB_ROOM = 'kb'

export const uuid = (): string => globalThis.crypto.randomUUID()

const user = (id: string) => ({ data: { type: 'user', id } })

/** A JSON:API attribute value of an anchor. */
function anchorJson(anchor: AnchorData) {
  return {
    section: anchor.section,
    exact: anchor.exact,
    prefix: anchor.prefix,
    suffix: anchor.suffix,
    pageHash: anchor.pageHash,
  }
}

/** The op that makes a thread. Write its first comment after it. */
export function createThreadOp(id: string, pageId: string, anchor: AnchorData, me: KbUser): StoreOp {
  return {
    op: 'upsert',
    document: {
      data: {
        type: 'comment-thread',
        id,
        attributes: { page: pageId, anchor: anchorJson(anchor), state: 'open' },
        relationships: { author: user(me.id) },
      },
    },
  }
}

/** The op that resolves or reopens a thread. The page and the anchor do not change. */
export function threadStateOp(thread: CommentThread, state: 'open' | 'resolved'): StoreOp {
  const anchor = thread.anchor
  return {
    op: 'upsert',
    document: {
      data: {
        type: 'comment-thread',
        id: thread.id,
        attributes: {
          page: thread.page,
          anchor: anchorJson({
            section: anchor.section ?? null,
            exact: anchor.exact,
            prefix: anchor.prefix,
            suffix: anchor.suffix,
            pageHash: anchor.pageHash,
          }),
          state,
        },
      },
    },
  }
}

/** The op that writes a comment: a new one, an edit (same id) or a soft delete. */
export function commentOp(
  id: string,
  threadId: string,
  body: string,
  me: KbUser,
  deleted = false,
): StoreOp {
  return {
    op: 'upsert',
    document: {
      data: {
        type: 'comment',
        id,
        attributes: { body: deleted ? '' : body, deleted },
        relationships: {
          thread: { data: { type: 'comment-thread', id: threadId } },
          author: user(me.id),
        },
      },
    },
  }
}

/** The op that puts the signed-in user in the store, so the records can name it at once. */
export function userDocument(me: KbUser) {
  return {
    data: {
      type: 'user',
      id: me.id,
      attributes: { login: me.login, name: me.name, avatarUrl: me.avatarUrl },
    },
  }
}

/** The writable attributes of a note. */
export interface NoteFields {
  title: string
  project: string
  group: string
  parent: string | null
  status: string
}

/** The op that makes or changes a note. The server sets `publish` and the times. */
export function documentOp(id: string, fields: NoteFields, me: KbUser): StoreOp {
  return {
    op: 'upsert',
    document: {
      data: {
        type: 'document',
        id,
        attributes: {
          title: fields.title,
          kind: 'note',
          project: fields.project,
          group: fields.group,
          parent: fields.parent,
          status: fields.status,
        },
        relationships: { owner: user(me.id) },
      },
    },
  }
}

/** The op of a comment event on a note: the server sends the notifications from it. */
export function commentEventOp(
  documentId: string,
  threadId: string,
  commentId: string,
  kind: 'commented' | 'replied' | 'resolved',
): StoreOp {
  return {
    op: 'upsert',
    document: {
      data: {
        type: 'comment-event',
        id: uuid(),
        attributes: { document: documentId, threadId, commentId, kind },
      },
    },
  }
}

/** The comments of a thread, the oldest first. A comment with no time yet is the newest. */
export function commentsOf(comments: readonly Comment[], threadId: string): Comment[] {
  const time = (c: Comment) => (c.createdAt ? Date.parse(c.createdAt) : Number.MAX_SAFE_INTEGER)
  return comments.filter(c => c.thread?.id === threadId).sort((a, b) => time(a) - time(b))
}
