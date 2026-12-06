// The JSON:API documents of the records, with the users that they name in `included`
// (CONTRACT.md: "`user` ... fed with each record that names it").
import type { JsonApiDocument } from '@dovetail-ts/protocol'
import {
  commentEventResource,
  commentResource,
  document,
  documentResource,
  threadResource,
  userResource,
} from './jsonapi.ts'
import type { Repos } from './repos.ts'
import type { Comment, CommentEvent, KbDocument, Thread } from './types.ts'

const users = async (repos: Repos, ids: (string | null)[]) =>
  (await repos.users(ids.filter((id): id is string => id !== null))).map(userResource)

export async function threadDocument(repos: Repos, thread: Thread): Promise<JsonApiDocument> {
  return document(
    threadResource(thread),
    await users(repos, [thread.authorId, thread.resolvedById]),
  )
}

export async function commentDocument(repos: Repos, comment: Comment): Promise<JsonApiDocument> {
  return document(commentResource(comment), await users(repos, [comment.authorId]))
}

export async function noteDocument(repos: Repos, note: KbDocument): Promise<JsonApiDocument> {
  return document(documentResource(note), await users(repos, [note.ownerId]))
}

export async function eventDocument(repos: Repos, event: CommentEvent): Promise<JsonApiDocument> {
  return document(commentEventResource(event), await users(repos, [event.authorId]))
}

/** The threads with their comments, and the users of both, in `included` (`GET /api/threads`). */
export async function threadsDocument(
  repos: Repos,
  threads: Thread[],
  comments: Comment[],
): Promise<JsonApiDocument> {
  const ids = [
    ...threads.flatMap(t => [t.authorId, t.resolvedById]),
    ...comments.map(c => c.authorId),
  ]
  return {
    data: threads.map(threadResource),
    included: [...comments.map(commentResource), ...(await users(repos, ids))],
  }
}

/** The notes with their owners in `included` (`GET /api/documents`). */
export async function notesDocument(repos: Repos, notes: KbDocument[]): Promise<JsonApiDocument> {
  return {
    data: notes.map(documentResource),
    included: await users(
      repos,
      notes.map(n => n.ownerId),
    ),
  }
}
