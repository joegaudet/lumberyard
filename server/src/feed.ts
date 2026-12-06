// What the server sends outside the answer of a write: store feeds to other rooms, and
// notifications. The DovetailServer does it; the tests give a recorder.
import type { JsonApiDocument } from '@dovetail-ts/protocol'
import type { NotifyPayload } from '@dovetail-ts/server'

export interface Feed {
  publish(room: string, document: JsonApiDocument): void
  notify(userId: string, payload: NotifyPayload): Promise<unknown>
}

/** A Feed that keeps each call, for tests. */
export class RecordingFeed implements Feed {
  readonly published: { room: string; document: JsonApiDocument }[] = []
  readonly notified: { userId: string; payload: NotifyPayload }[] = []

  publish(room: string, document: JsonApiDocument): void {
    this.published.push({ room, document: structuredClone(document) })
  }

  async notify(userId: string, payload: NotifyPayload): Promise<void> {
    this.notified.push({ userId, payload: structuredClone(payload) })
  }

  clear(): void {
    this.published.length = 0
    this.notified.length = 0
  }
}
