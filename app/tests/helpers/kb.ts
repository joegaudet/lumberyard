// The app on the in-page fake server, for an application test: `setupKb(hooks)` after
// `setupApplicationTest(hooks)`. Each test gets a new fake server and new databases.
import { FakeBackend } from '../../fake/backend.ts'
import type { FakeBackendOptions } from '../../fake/backend.ts'
import { useFakeBackend } from '../../fake/api.ts'
import { FakeClient } from '../../fake/client.ts'
import type { KbUser } from 'kb/services/session'

export interface KbTest {
  /** The fake server of the test. */
  readonly backend: FakeBackend
  /** A started client of another user, stopped at the end of the test. */
  client(user: KbUser): Promise<FakeClient>
}

export function setupKb(
  hooks: NestedHooks,
  options: FakeBackendOptions | (() => FakeBackendOptions) = {},
): KbTest {
  let backend: FakeBackend | undefined
  let clients: FakeClient[] = []
  hooks.beforeEach(function () {
    backend = new FakeBackend(typeof options === 'function' ? options() : options)
    useFakeBackend(this.owner, backend)
  })
  hooks.afterEach(async function () {
    await Promise.all(clients.map(client => client.stop()))
    clients = []
    await backend?.destroy()
    backend = undefined
  })
  return {
    get backend() {
      if (!backend) throw new Error('The fake server is made in beforeEach.')
      return backend
    },
    async client(user: KbUser) {
      if (!backend) throw new Error('The fake server is made in beforeEach.')
      const client = await new FakeClient(backend, user).start()
      clients.push(client)
      return client
    },
  }
}
