// Another user on the fake server: an own Dovetail client (connection, sync client with an own
// queue, presence), with no app. The tests use it as the second person in the room.
import {
  Connection,
  DocSession,
  LOCAL_LOCKS,
  PresenceRoom,
  SyncClient,
  WriteQueue,
  openDovetailDB,
} from '@dovetail-ts/core'
import type { StoreSink } from '@dovetail-ts/core'
import { MemoryDocStorage } from '@dovetail-ts/crdt'
import type { YjsDocHandle } from '@dovetail-ts/crdt-yjs'
import { yjsEngine } from '@dovetail-ts/crdt-yjs'
import type { Resource, StoreOp } from '@dovetail-ts/protocol'
import { commentOp, createThreadOp, threadStateOp, uuid } from 'kb/lib/records'
import type { CommentThread } from 'kb/lib/records'
import type { AnchorData } from 'kb/lib/anchor'
import { presenceUser } from 'kb/services/session'
import type { KbUser } from 'kb/services/session'
import { NetworkSwitch } from './backend.ts'
import type { FakeBackend } from './backend.ts'

const key = (type: string, id: string) => `${type}:${id}`

/** Waits until `read` gives a value (not undefined, null or false). */
export async function waitFor<T>(read: () => T | undefined | null | false, timeout = 4000): Promise<T> {
  const end = Date.now() + timeout
  for (;;) {
    const value = read()
    if (value !== undefined && value !== null && value !== false) return value
    if (Date.now() > end) throw new Error('waitFor: the value did not come in time.')
    await new Promise(resolve => setTimeout(resolve, 10))
  }
}

export class FakeClient {
  readonly user: KbUser
  readonly network = new NetworkSwitch()
  readonly connection: Connection
  /** The records that the feeds gave this client, by `type:id`. */
  readonly records = new Map<string, Resource>()
  #backend: FakeBackend
  #sync: SyncClient | undefined
  #stops: (() => void)[] = []
  #presence = new Map<string, PresenceRoom>()

  constructor(backend: FakeBackend, user: KbUser) {
    this.#backend = backend
    this.user = user
    this.connection = new Connection({
      transport: () => backend.connect(),
      getToken: () => `fake:${user.id}`,
      network: this.network,
      backoff: { base: 20, max: 200 },
    })
  }

  /** Opens the queue, starts the sync client and connects. */
  async start(): Promise<this> {
    const name = this.#backend.database(`client-${this.user.login}`)
    const db = await openDovetailDB(name)
    const sync = new SyncClient({
      connection: this.connection,
      sink: this.#sink,
      queue: new WriteQueue(db),
      locks: LOCAL_LOCKS,
      lockName: name,
      channel: undefined,
      backoff: { base: 20, max: 200 },
    })
    this.#sync = sync
    await sync.start()
    this.connection.connect()
    return this
  }

  get sync(): SyncClient {
    if (!this.#sync) throw new Error('Start the client first.')
    return this.#sync
  }

  /** Joins the store feed of a room. */
  subscribe(room: string): void {
    this.#stops.push(this.sync.subscribe(room))
  }

  write(room: string, op: StoreOp): Promise<string> {
    return this.sync.write(room, op)
  }

  record(type: string, id: string): Resource | undefined {
    return this.records.get(key(type, id))
  }

  all(type: string): Resource[] {
    return [...this.records.values()].filter(record => record.type === type)
  }

  /** Starts a thread on a page: the thread, then its first comment. Gives the thread id. */
  async startThread(pageId: string, anchor: AnchorData, body: string): Promise<string> {
    const id = uuid()
    await this.write(`page:${pageId}`, createThreadOp(id, pageId, anchor, this.user))
    await this.write(`page:${pageId}`, commentOp(uuid(), id, body, this.user))
    return id
  }

  /** Adds a comment to a thread of a page. Gives the comment id. */
  async reply(pageId: string, threadId: string, body: string): Promise<string> {
    const id = uuid()
    await this.write(`page:${pageId}`, commentOp(id, threadId, body, this.user))
    return id
  }

  /** Resolves or reopens a thread that this client has from a feed. */
  async setState(threadId: string, state: 'open' | 'resolved'): Promise<void> {
    const record = this.record('comment-thread', threadId) ?? this.#backend.get('comment-thread', threadId)
    if (!record) throw new Error(`No thread ${threadId}.`)
    const attributes = record.attributes ?? {}
    const thread = {
      id: record.id,
      page: String(attributes['page']),
      anchor: attributes['anchor'],
    } as unknown as CommentThread
    await this.write(`page:${thread.page}`, threadStateOp(thread, state))
  }

  /** The presence of this user in a room with no document. */
  presence(room: string): PresenceRoom {
    let presence = this.#presence.get(room)
    if (!presence) {
      presence = new PresenceRoom({ connection: this.connection, room, user: presenceUser(this.user) })
      this.#presence.set(room, presence)
    }
    return presence
  }

  /** The Yjs document `body` of a room, synced, with the presence on its awareness. */
  async doc(room: string): Promise<{ handle: YjsDocHandle; session: DocSession; presence: PresenceRoom }> {
    const handle = yjsEngine().create()
    const session = new DocSession({
      connection: this.connection,
      room,
      doc: 'body',
      handle,
      storage: new MemoryDocStorage(),
    })
    await session.start()
    const presence = new PresenceRoom({ awareness: handle.awareness, user: presenceUser(this.user) })
    this.#stops.push(() => {
      presence.destroy()
      void session.destroy()
    })
    return { handle, session, presence }
  }

  /** Waits until this client has the record. */
  waitForRecord(type: string, id: string): Promise<Resource> {
    return waitFor(() => this.record(type, id))
  }

  /** Stops the client. */
  async stop(): Promise<void> {
    for (const stop of this.#stops.splice(0)) stop()
    for (const presence of this.#presence.values()) presence.destroy()
    this.#presence.clear()
    await this.#sync?.stop()
    this.connection.close()
  }

  readonly #sink: StoreSink = {
    apply: (op: StoreOp) => {
      if (op.op === 'delete') {
        this.records.delete(key(op.ref.type, op.ref.id))
        return
      }
      const { data, included = [] } = op.document
      const list = data === null ? [] : Array.isArray(data) ? data : [data]
      for (const record of [...list, ...included]) this.records.set(key(record.type, record.id), record)
    },
    peek: ref => this.records.get(key(ref.type, ref.id)),
  }
}
