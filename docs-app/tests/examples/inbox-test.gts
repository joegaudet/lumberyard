// The samples of the testing guide (testing/harnesses.md): a notification in the inbox of Ana.
// The page shows the code between `#region` and `#endregion`.
import { module, test } from 'qunit'
import { render } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { Inbox, InboxButton } from '@dovetail-ts/notifications'
import { InboxButtonHarness, InboxHarness } from '@dovetail-ts/test-support'
import type SessionService from 'kb/services/session'
import { harnessOf } from 'kb/tests/harnesses/host.ts'
import { ANA, BEN } from '../../../app/fake/fixtures.ts'
import { setupRenderingTest } from 'docs-app/tests/helpers'
import { startKb } from './setup.ts'

module('Example | inbox', function (hooks) {
  setupRenderingTest(hooks)

  test('a comment on a note of Ana shows in her inbox', async function () {
    // #region inbox
    const backend = await startKb(this.owner)
    const note = backend.seedDocument({ title: 'Release checklist', owner: ANA })
    await backend.live.server.notify(ANA.id, {
      verb: 'commented',
      actor: { type: 'user', id: BEN.id },
      target: { type: 'document', id: note },
      attributes: { title: 'Release checklist', actorName: 'Ben Okafor', actorLogin: 'ben' },
    })
    const session = this.owner.lookup('service:session') as SessionService
    await render(
      <template>
        {{#if session.inbox}}
          <InboxButton @inbox={{session.inbox}} />
          <Inbox @inbox={{session.inbox}} />
        {{/if}}
      </template>,
    )

    const button = new (harnessOf(InboxButtonHarness))(ember())
    const panel = new (harnessOf(InboxHarness))(ember())
    await button.unread.should.equal('1')
    await panel.notifications.should.deep.equal(['Ben Okafor commented on Release checklist'])
    // #endregion
    await backend.destroy()
  })
})
