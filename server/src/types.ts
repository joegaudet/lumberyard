// The records of the knowledge base (CONTRACT.md, "Records"), as the server keeps them.
import type { Anchor } from './anchor.ts'

/** A signed-in user. The id is `gh:<numeric GitHub id>`. */
export interface KbUser {
  id: string
  login: string
  name: string
  avatarUrl: string
}

export const THREAD_STATES = ['open', 'resolved', 'outdated'] as const
export type ThreadState = (typeof THREAD_STATES)[number]

export interface Thread {
  id: string
  page: string
  anchor: Anchor
  state: ThreadState
  /** True when the server did not find `exact` in its section. Kept also for a resolved thread. */
  anchorLost: boolean
  /** The page hash of the last anchor check. */
  checkedHash: string
  authorId: string
  resolvedById: string | null
  createdAt: string
  resolvedAt: string | null
}

export interface Comment {
  id: string
  threadId: string
  body: string
  deleted: boolean
  authorId: string
  createdAt: string
  editedAt: string | null
}

export const DOCUMENT_STATUSES = ['draft', 'in-review', 'current', 'superseded'] as const
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number]

export const PUBLISH_STATES = ['none', 'pending', 'open', 'merged', 'failed'] as const
export type PublishStateName = (typeof PUBLISH_STATES)[number]

export interface PublishState {
  state: PublishStateName
  prUrl: string | null
  key: string | null
  hash: string | null
  error: string | null
}

export const NO_PUBLISH: PublishState = {
  state: 'none',
  prUrl: null,
  key: null,
  hash: null,
  error: null,
}

export interface KbDocument {
  id: string
  title: string
  kind: 'note'
  /** A project slug of the index, or `workbench`. */
  project: string
  group: string
  parent: string | null
  status: DocumentStatus
  ownerId: string
  createdAt: string
  updatedAt: string
  publish: PublishState
  /** The pull request of the last publish (server only). */
  prRepo: string | null
  prNumber: number | null
  prBranch: string | null
  /** The sha256 of the file that the base branch has from the last merged publish (server only). */
  baseHash: string | null
}

export const EVENT_KINDS = ['commented', 'replied', 'resolved'] as const
export type EventKind = (typeof EVENT_KINDS)[number]

export interface CommentEvent {
  id: string
  documentId: string
  threadId: string
  commentId: string
  kind: EventKind
  authorId: string
  createdAt: string
}

/** The project of a note that goes to the Workbench repo. */
export const WORKBENCH = 'workbench'
