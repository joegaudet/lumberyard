// The notes (CONTRACT.md, "document" and "comment-event"): the reads of the store, the loads of
// `GET /api/orgs/<org>/documents`, and the writes. A write is optimistic, as for the comments:
// Dovetail applies it to the store at once and queues it. The body of a note is not here: it is
// the Yjs document `body` of the room `doc:<id>` (the `<Editor>`).
import Service, { service } from '@ember/service'
import type { DovetailService } from '@dovetail-ts/ember'
import type { JsonApiDocument } from '@dovetail-ts/protocol'
import { ApiError } from './api.ts'
import type ApiService from './api.ts'
import type SessionService from './session.ts'
import { orgApi } from 'kb/lib/org'
import { commentEventOp, docRoom, documentOp, uuid, withLinkage } from 'kb/lib/records'
import type { Document, NoteFields, StoreService } from 'kb/lib/records'

export type CommentEventKind = 'commented' | 'replied' | 'resolved'

export default class NotesService extends Service {
  @service declare api: ApiService
  @service declare dovetail: DovetailService
  @service declare session: SessionService
  @service declare store: StoreService

  /** Each note of the store. */
  get all(): Document[] {
    return [...this.store.peekAll<Document>('document')].filter(note => note.title !== undefined)
  }

  /** The note `id`, or null. It reads the live list: a peek of a missing record is not tracked. */
  note(id: string): Document | null {
    return this.all.find(note => note.id === id) ?? null
  }

  /** True when the signed-in user owns the note. */
  isMine(note: Document): boolean {
    const me = this.session.user
    return me !== null && note.owner?.id === me.id
  }

  /** Loads each note (`GET /api/orgs/<org>/documents`) through the ledger of Dovetail. */
  async load(): Promise<void> {
    this.#receive(await this.api.json<JsonApiDocument>(orgApi('/documents')))
  }

  /** The notes that this tab made. The store has them from the write. */
  readonly #made = new Set<string>()

  /**
   * Loads one note (`GET /api/orgs/<org>/documents/<id>`). Gives false when the server does not
   * have it: a note that the user just made can still be in the queue, so look in the store too.
   * A note that this tab made is not loaded: the store has it, and before the write arrives the
   * GET gets only a 404 (and the browser logs an error for it).
   */
  async loadOne(id: string): Promise<boolean> {
    if (this.#made.has(id)) return false
    try {
      this.#receive(
        await this.api.json<JsonApiDocument>(orgApi(`/documents/${encodeURIComponent(id)}`)),
      )
      return true
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return false
      throw error
    }
  }

  #receive(document: JsonApiDocument): void {
    const ledger = this.dovetail.sync?.ledger
    if (ledger) ledger.receive({ op: 'upsert', document })
    else this.store.push(withLinkage(document) as Parameters<StoreService['push']>[0])
  }

  #me() {
    const me = this.session.user
    if (!me) throw new Error('Sign in to write a note.')
    return me
  }

  /** Makes a note. Gives its id. */
  async create(fields: NoteFields): Promise<string> {
    const me = this.#me()
    const id = uuid()
    this.#made.add(id)
    await this.dovetail.write(docRoom(id), documentOp(id, fields, me))
    return id
  }

  /** Changes the fields of a note. The owner stays. */
  async save(note: Document, fields: NoteFields): Promise<void> {
    const me = this.#me()
    await this.dovetail.write(
      docRoom(note.id),
      documentOp(note.id, fields, me, note.owner?.id ?? me.id),
    )
  }

  /**
   * Starts the publish of a note (`POST /api/orgs/<org>/documents/<id>/publish`). The server
   * answers 202 with the note in the state `pending`, then sends each change of the state in the
   * rooms.
   */
  async publish(id: string): Promise<void> {
    const document = await this.api.post<JsonApiDocument>(
      orgApi(`/documents/${encodeURIComponent(id)}/publish`),
    )
    if (document) this.#receive(document)
  }

  /**
   * Tells the server about a comment on the text of a note (a Dovetail thread in the Yjs
   * document, which the server cannot read). The server sends the notifications from it.
   */
  async commentEvent(
    noteId: string,
    threadId: string,
    commentId: string,
    kind: CommentEventKind,
  ): Promise<void> {
    await this.dovetail.write(docRoom(noteId), commentEventOp(noteId, threadId, commentId, kind))
  }
}

declare module '@ember/service' {
  interface Registry {
    notes: NotesService
  }
}
