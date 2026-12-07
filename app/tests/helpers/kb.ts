// The app on the in-page fake server, for an application test: `setupKb(hooks)` after
// `setupApplicationTest(hooks)`. Each test gets a new fake server and new databases.
import { FakeBackend } from '../../fake/backend.ts'
import type { FakeBackendOptions } from '../../fake/backend.ts'
import { useFakeBackend } from '../../fake/api.ts'
import { FakeClient } from '../../fake/client.ts'
import type { KbUser } from 'kb/services/session'
import { clearLayout } from './workspace.ts'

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
    clearLayout()
    backend = new FakeBackend(typeof options === 'function' ? options() : options)
    useFakeBackend(this.owner, backend)
  })
  hooks.afterEach(async function () {
    await Promise.all(clients.map(client => client.stop()))
    clients = []
    await backend?.destroy()
    backend = undefined
    clearLayout()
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

/**
 * Reads `read` until `check` holds, or the time runs out, and gives the last value: for the
 * values that no harness has (the server records, the client of another user, the highlights).
 * Assert on the value after it.
 */
export async function eventually<T>(
  read: () => T | Promise<T>,
  check: (value: T) => boolean,
  timeout = 4000,
): Promise<T> {
  const end = Date.now() + timeout
  for (;;) {
    const value = await read()
    if (check(value) || Date.now() > end) return value
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}
