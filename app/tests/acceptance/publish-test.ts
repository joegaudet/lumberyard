// The publish of a note: the panel follows the publish chart as the server moves the state, a
// publish while the pull request is open updates it, and a failed publish retries.
import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { GridHarness } from '@ember-lattice/test-support'
import { eventually, setupKb } from '../helpers/kb.ts'
import { NoteHarness, PublishPanelHarness } from '../harnesses/notes.ts'
import { ANA } from '../../fake/fixtures.ts'

const PR = 'https://github.com/joegaudet/example/pull/7'

module('Acceptance | publish', function (hooks) {
  setupApplicationTest(hooks)
  const kb = setupKb(hooks)

  const publishState = (id: string) => {
    const publish = kb.backend.get('document', id)?.attributes?.['publish']
    return publish && typeof publish === 'object' && !Array.isArray(publish)
      ? publish['state']
      : undefined
  }

  test('a note goes from not published to a pull request, then merged', async function (assert) {
    const id = kb.backend.seedDocument({ title: 'Release checklist', owner: ANA })
    await visit(`/ember-workbench/notes/${id}`)
    const panel = new PublishPanelHarness(ember())
    await panel.state.should.equal('none')
    await panel.label.should.equal('Not published')
    await panel.button.should.equal('Publish')

    await panel.publish()
    await panel.state.should.equal('pending')
    await panel.label.should.equal('Publishing')
    await panel.canPublish.should.equal(false)
    assert.deepEqual(kb.backend.publishes, [id], 'the server got one publish')
    assert.strictEqual(publishState(id), 'pending')

    kb.backend.finishPublish(id, 'open')
    await panel.state.should.equal('open')
    await panel.label.should.equal('Pull request open')
    await panel.prUrl.should.equal(PR)
    await panel.button.should.equal('Update the pull request')
    await new NoteHarness(ember()).publishState.should.equal('Pull request open')

    // A publish while the pull request is open updates that pull request.
    await panel.publish()
    await panel.state.should.equal('pending')
    kb.backend.finishPublish(id, 'open')
    await panel.state.should.equal('open')
    await panel.prUrl.should.equal(PR)
    assert.deepEqual(kb.backend.publishes, [id, id])

    kb.backend.finishPublish(id, 'merged')
    await panel.state.should.equal('merged')
    await panel.label.should.equal('Merged')
    await panel.button.should.equal('Publish again')
    await panel.description.should.equal('The pull request merged. The note is in git.')
  })

  test('a failed publish shows why, and retries', async function (assert) {
    const id = kb.backend.seedDocument({ title: 'Release checklist', owner: ANA })
    await visit(`/ember-workbench/notes/${id}`)
    const panel = new PublishPanelHarness(ember())
    await panel.publish()
    await panel.state.should.equal('pending')

    kb.backend.finishPublish(id, 'failed', 'The file changed in git since the last publish.')
    await panel.state.should.equal('failed')
    await panel.error.should.equal('The file changed in git since the last publish.')
    await panel.button.should.equal('Retry')

    await panel.publish()
    await panel.state.should.equal('pending')
    await panel.error.should.equal('')
    const state = await eventually(
      () => publishState(id),
      value => value === 'pending',
    )
    assert.strictEqual(state, 'pending', 'the server publishes again')
    kb.backend.finishPublish(id, 'open')
    await panel.state.should.equal('open')
  })

  test('a publish that the server refuses fails at once, and retries', async function () {
    const id = kb.backend.seedDocument({ title: 'Release checklist', owner: ANA })
    kb.backend.publishBlocked = 'Publishing needs GITHUB_TOKEN.'
    await visit(`/ember-workbench/notes/${id}`)
    const panel = new PublishPanelHarness(ember())
    await panel.publish()
    await panel.state.should.equal('failed')
    await panel.error.should.equal('Publishing needs GITHUB_TOKEN.')

    kb.backend.publishBlocked = null
    await panel.publish()
    await panel.state.should.equal('pending')
  })

  test('the notes grid shows the publish state, live', async function () {
    const id = kb.backend.seedDocument({ title: 'Release checklist', owner: ANA })
    await visit('/ember-workbench/notes')
    const grid = GridHarness.named(ember(), 'Notes')
    await grid.rowCount.should.equal(1)
    await grid.cell(0, 'publish').text.should.equal('Not published')
    kb.backend.finishPublish(id, 'open')
    await grid.cell(0, 'publish').text.should.equal('Pull request open')
  })
})
