// The samples of the testing guide (testing/harnesses.md): a reply in a comment thread. The page
// shows the code between `#region` and `#endregion`.
import { module, test } from 'qunit'
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { render } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import ThreadCard from 'kb/components/thread-card'
import type CommentsService from 'kb/services/comments'
import { LoadThreads } from '../../../app/stories/support.gts'
import { ThreadHarness } from '../../../app/tests/harnesses/comments.ts'
import { BEN, CODEGEN } from '../../../app/fake/fixtures.ts'
import { setupRenderingTest } from 'docs-app/tests/helpers'
import { startKb } from './setup.ts'

/** The card of one thread, from the store. */
class Thread extends Component<{ Args: { id: string } }> {
  @service declare comments: CommentsService

  get thread() {
    return this.comments.thread(this.args.id)
  }

  <template>
    {{#if this.thread}}
      <ThreadCard @thread={{this.thread}} />
    {{/if}}
  </template>
}

module('Example | thread', function (hooks) {
  setupRenderingTest(hooks)

  test('a reply shows in the thread', async function () {
    // #region thread-reply
    const backend = await startKb(this.owner)
    const id = backend.seedThread({
      page: CODEGEN,
      anchor: { section: 'goals', exact: 'The generated files are committed.' },
      author: BEN,
      comments: [{ author: BEN, body: 'Do we commit the generated files?' }],
    })
    await render(
      <template>
        <LoadThreads @page={{CODEGEN}}>
          <Thread @id={{id}} />
        </LoadThreads>
      </template>,
    )

    const thread = new ThreadHarness(ember())
    await thread.comments.should.deep.equal(['Do we commit the generated files?'])
    await thread.comment(0).canChange.should.equal(false)

    await thread.reply('Yes: a review then shows each change.')
    await thread.authors.should.deep.equal(['Ben Okafor', 'Ana Lima'])
    await thread.comment(1).canChange.should.equal(true)
    // #endregion
    await backend.destroy()
  })
})
