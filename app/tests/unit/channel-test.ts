// The fake server over a BroadcastChannel (fake/channel.ts): the frames of the landing page share
// one server. Two BroadcastChannel objects of one name in one page get the messages of each
// other, so one page can test it.
import { module, test } from 'qunit'
import { orgApi } from 'kb/lib/org'
import { pageRoom, uuid } from 'kb/lib/records'
import type { KbUser } from 'kb/services/session'
import { FakeBackend } from '../../fake/backend.ts'
import { ChannelBackend, findHost, serveChannel } from '../../fake/channel.ts'
import { FakeClient } from '../../fake/client.ts'
import { ANA, BEN, CODEGEN } from '../../fake/fixtures.ts'

const ANCHOR = {
  section: 'summary',
  exact: 'the same contract',
  prefix: 'The client and the server read ',
  suffix: ', so they agree on each record.',
  pageHash: `sha-${CODEGEN}-1`,
}

module('Unit | the fake server over a BroadcastChannel', function (hooks) {
  const stops: (() => unknown)[] = []
  hooks.afterEach(async () => {
    for (const stop of stops.splice(0).reverse()) await stop()
  })

  /** A server on a new channel, as the first frame has it. Gives the name of the channel. */
  function server(): { name: string; backend: FakeBackend } {
    const name = `kb-test-${uuid()}`
    const backend = new FakeBackend()
    const stop = serveChannel(backend, name)
    stops.push(() => backend.destroy(), stop)
    return { name, backend }
  }

  /** Another frame on the channel, as `user`. */
  async function frame(name: string, user: KbUser) {
    const host = await findHost(name)
    if (!host) throw new Error('No server on the channel.')
    const backend = new ChannelBackend(name, host, { me: user })
    const client = await new FakeClient(backend, user).start()
    stops.push(
      () => backend.leave(),
      () => client.stop(),
    )
    return { backend, client }
  }

  test('a write of one client reaches the other client', async function (assert) {
    const { name, backend } = server()
    const ana = await frame(name, ANA)
    const ben = await frame(name, BEN)
    // Ben is in the room before Ana writes: the feed sends only the changes after the join.
    const joined = new Promise<void>(resolve =>
      ben.client.connection.onJoin(pageRoom(CODEGEN), () => resolve()),
    )
    ben.client.subscribe(pageRoom(CODEGEN))
    await joined

    const id = await ana.client.startThread(CODEGEN, ANCHOR, 'Which contract is it?')

    const thread = await ben.client.waitForRecord('comment-thread', id)
    assert.strictEqual(thread.attributes?.['page'], CODEGEN, 'Ben has the thread of Ana')
    assert.ok(backend.get('comment-thread', id), 'the server of the first frame has it')
  })

  test('the HTTP requests go to the server, as the person of the frame', async function (assert) {
    const { name } = server()
    const ana = await frame(name, ANA)
    const ben = await frame(name, BEN)
    await ana.client.startThread(CODEGEN, ANCHOR, 'Which contract is it?')

    const me = (await (await ben.backend.fetch('/api/me')).json()) as {
      data: { attributes: { login: string } }
    }
    assert.strictEqual(me.data.attributes.login, 'ben')
    const threads = (await (await ben.backend.fetch(orgApi('/threads'))).json()) as {
      data: unknown[]
    }
    assert.strictEqual(threads.data.length, 1, 'Ben reads the thread of Ana')
  })

  test('with no server on the channel, findHost gives null', async function (assert) {
    assert.strictEqual(await findHost(`kb-test-${uuid()}`, 300), null)
  })
})
