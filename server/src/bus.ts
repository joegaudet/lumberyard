// The bus between the instances of Lumberyard (ADR-0007), on Postgres LISTEN/NOTIFY. Each
// instance listens on one channel. A message goes to each instance on the channel, the sender
// too, in the order of the sends of one instance. A message that is too large for one NOTIFY
// goes into the table `bus_messages`, and the NOTIFY has its id. The purge deletes those rows
// after one hour. A NOTIFY with no listener is lost: the bus is for live changes only.
// `dovetailBus` carries the messages of the Dovetail servers on the same bus, so the rooms work
// over each instance.
import type { BusMessage, ServerBus } from '@dovetail-ts/server'
import type { Db } from './db.ts'

export interface Bus {
  /** Sends a JSON message to each instance. It resolves when Postgres has the message. */
  publish(message: unknown): Promise<void>
  /** Calls `listener` with each message. Gives a function that stops it. */
  subscribe(listener: (message: unknown) => void): () => void
  /** Stops the LISTEN. */
  close(): Promise<void>
}

export interface PgBusOptions {
  db: Db
  /** The channel. Default `lumberyard`. */
  channel?: string
  /** The most bytes of a message in the NOTIFY. Postgres takes 8000 bytes or less. Default 7000. */
  maxPayload?: number
  onError: (error: unknown) => void
}

/** The prefix of a payload that is the id of a row of `bus_messages`. */
const REF = '#'

export class PgBus implements Bus {
  readonly #db: Db
  readonly #channel: string
  readonly #max: number
  readonly #onError: (error: unknown) => void
  readonly #listeners = new Set<(message: unknown) => void>()
  /** The sends, one at a time, so the messages of this instance keep their order. */
  #sends: Promise<void> = Promise.resolve()
  /** The received payloads, one at a time, so a message from the table keeps its place. */
  #inbox: Promise<void> = Promise.resolve()
  #unlisten: (() => Promise<void>) | null = null

  private constructor(options: PgBusOptions) {
    this.#db = options.db
    this.#channel = options.channel ?? 'lumberyard'
    this.#max = options.maxPayload ?? 7000
    this.#onError = options.onError
    if (!/^[a-z_][a-z0-9_]*$/.test(this.#channel))
      throw new Error('The channel of the bus must be a lower-case SQL name.')
  }

  /** A bus that listens on the channel. The Db must be able to LISTEN. */
  static async open(options: PgBusOptions): Promise<PgBus> {
    const bus = new PgBus(options)
    const listen = options.db.listen
    if (!listen) throw new Error('The database cannot LISTEN, so it cannot carry a bus.')
    bus.#unlisten = await listen(bus.#channel, payload => bus.#receive(payload))
    return bus
  }

  /** Deletes the large messages that are older than one hour. Gives the count. */
  static async purge(db: Db): Promise<number> {
    const { rows } = await db.query(
      "delete from bus_messages where created_at < now() - interval '1 hour' returning id",
    )
    return rows.length
  }

  publish(message: unknown): Promise<void> {
    const send = this.#sends.then(async () => {
      const text = JSON.stringify(message)
      let payload = text
      if (Buffer.byteLength(text) > this.#max) {
        const { rows } = await this.#db.query<{ id: string | number }>(
          'insert into bus_messages (body) values ($1) returning id',
          [text],
        )
        payload = `${REF}${rows[0]?.id}`
      }
      await this.#db.query('select pg_notify($1, $2)', [this.#channel, payload])
    })
    this.#sends = send.catch(() => {})
    return send
  }

  subscribe(listener: (message: unknown) => void): () => void {
    const own = (message: unknown) => listener(message)
    this.#listeners.add(own)
    return () => void this.#listeners.delete(own)
  }

  async close(): Promise<void> {
    this.#listeners.clear()
    const unlisten = this.#unlisten
    this.#unlisten = null
    await unlisten?.()
    await this.#inbox
  }

  #receive(payload: string): void {
    this.#inbox = this.#inbox
      .then(async () => {
        let text: string | undefined = payload
        if (payload.startsWith(REF)) {
          const { rows } = await this.#db.query<{ body: string }>(
            'select body from bus_messages where id = $1',
            [payload.slice(REF.length)],
          )
          text = rows[0]?.body
        }
        if (text === undefined) return
        const message: unknown = JSON.parse(text)
        for (const listener of [...this.#listeners]) {
          try {
            listener(message)
          } catch (error) {
            this.#onError(error)
          }
        }
      })
      .catch(error => this.#onError(error))
  }
}

/** A note of the bus with a message of the Dovetail server (ADR 0027 of Dovetail). */
interface DovetailNote {
  kind: 'dovetail'
  message: BusMessage
}

const isDovetailNote = (note: unknown): note is DovetailNote =>
  typeof note === 'object' &&
  note !== null &&
  (note as { kind?: unknown }).kind === 'dovetail' &&
  typeof (note as { message?: unknown }).message === 'object'

/**
 * The bus of the Dovetail server on the bus of Lumberyard. Each instance then has one LISTEN
 * connection for both. The Dovetail server skips its own messages, and checks the ops of the
 * other servers.
 */
export function dovetailBus(bus: Bus): ServerBus {
  return {
    publish: message => bus.publish({ kind: 'dovetail', message } satisfies DovetailNote),
    subscribe: listener =>
      bus.subscribe(note => {
        if (isDovetailNote(note)) listener(note.message)
      }),
  }
}
