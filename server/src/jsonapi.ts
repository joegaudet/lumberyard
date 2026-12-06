// The JSON:API resources of the records (CONTRACT.md, "Records"), and the error helpers.
import type { JsonApiDocument, JsonApiError, JsonObject, Resource } from '@dovetail-ts/protocol'
import type { Comment, CommentEvent, KbDocument, KbUser, Thread } from './types.ts'

export const JSON_API = 'application/vnd.api+json'

const ref = (type: string, id: string | null) => ({ data: id === null ? null : { type, id } })

export function userResource(user: KbUser): Resource {
  return {
    type: 'user',
    id: user.id,
    attributes: { login: user.login, name: user.name, avatarUrl: user.avatarUrl },
  }
}

export function threadResource(t: Thread): Resource {
  return {
    type: 'comment-thread',
    id: t.id,
    attributes: {
      page: t.page,
      anchor: { ...t.anchor },
      state: t.state,
      anchorLost: t.anchorLost,
      createdAt: t.createdAt,
      resolvedAt: t.resolvedAt,
    },
    relationships: { author: ref('user', t.authorId), resolvedBy: ref('user', t.resolvedById) },
  }
}

export function commentResource(c: Comment): Resource {
  return {
    type: 'comment',
    id: c.id,
    attributes: { body: c.body, createdAt: c.createdAt, editedAt: c.editedAt, deleted: c.deleted },
    relationships: { thread: ref('comment-thread', c.threadId), author: ref('user', c.authorId) },
  }
}

export function documentResource(d: KbDocument): Resource {
  return {
    type: 'document',
    id: d.id,
    attributes: {
      title: d.title,
      kind: d.kind,
      project: d.project,
      group: d.group,
      parent: d.parent,
      status: d.status,
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      publish: { ...d.publish },
    },
    relationships: { owner: ref('user', d.ownerId) },
  }
}

export function commentEventResource(e: CommentEvent): Resource {
  return {
    type: 'comment-event',
    id: e.id,
    attributes: {
      document: e.documentId,
      threadId: e.threadId,
      commentId: e.commentId,
      kind: e.kind,
      createdAt: e.createdAt,
    },
    relationships: { author: ref('user', e.authorId) },
  }
}

/** A document with `data` and, when there are any, the users in `included`. */
export function document(data: Resource | Resource[], included: Resource[] = []): JsonApiDocument {
  return included.length > 0 ? { data, included } : { data }
}

/** A JSON:API error with a status, and a pointer to the wrong field when there is one. */
export function apiError(
  status: number,
  title: string,
  detail?: string,
  pointer?: string,
): JsonApiError {
  const error: JsonApiError = { status: String(status), title }
  if (detail !== undefined) error.detail = detail
  if (pointer !== undefined) error.source = { pointer }
  return error
}

/** An object that `JSON.parse` could give: for the attributes of a write. */
export const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
