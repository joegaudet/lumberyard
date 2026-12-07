// The inspector of a page in the workspace (PRD FR-6, FR-9): the tabs Comments, Outline and
// Details in the AppShell Aside region, and the links between the threads and their passages.
import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, find, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { setupKb } from '../helpers/kb.ts'
import { clickInPage, selectInPage } from '../helpers/frame.ts'
import { InspectorHarness, PageToolbarHarness, PageViewHarness } from '../harnesses/page.ts'
import { WorkspaceSidebarHarness } from '../harnesses/app.ts'
import { BEN, CODEGEN, ONE_CONTRACT } from '../../fake/fixtures.ts'
import { LAYOUT_KEYS } from 'kb/services/layout'

const V2 = { 'kb.viewer-v2': true }

async function openPage(): Promise<{ view: PageViewHarness; inspector: InspectorHarness }> {
  await visit(`/ember-workbench/p/${CODEGEN}`)
  const view = new PageViewHarness(ember())
  await view.isReady.should.equal(true)
  return { view, inspector: new InspectorHarness(ember()) }
}

module('Acceptance | workspace inspector', function (hooks) {
  setupApplicationTest(hooks)

  module('comments on', function (hooks) {
    const kb = setupKb(hooks, { flags: V2 })

    test('the inspector is in the Aside region, with three tabs', async function (assert) {
      const { inspector } = await openPage()
      await inspector.tabs.should.deep.equal(['Comments', 'Outline', 'Details'])
      await inspector.selected.should.equal('comments')
      assert.ok(find('aside[data-jn-app-shell-aside] [data-test-inspector]'), 'in the Aside region')
    })

    test('the right arrow key selects the Outline tab, with the sections of the page (FR-9)', async function (assert) {
      const { inspector } = await openPage()
      await inspector.press('comments', 'ArrowRight')
      await inspector.selected.should.equal('outline')
      await inspector.outline.should.deep.equal([
        'Summary',
        'Goals and non-goals',
        'Proposed design',
      ])
      assert.strictEqual(localStorage.getItem(LAYOUT_KEYS.tab), 'outline', 'the tab stays')
    })

    test('a section of the Outline tab moves the frame to it (FR-9)', async function () {
      const { view, inspector } = await openPage()
      await inspector.select('outline')
      await inspector.goTo('Goals and non-goals')
      await view.frame.went.should.equal('goals')
    })

    test('the Details tab shows the owner, the dates and the related pages (FR-9)', async function () {
      const { inspector } = await openPage()
      await inspector.select('details')
      await inspector.details.should.deep.equal([
        'Owner Ben Okafor',
        'Status Draft',
        'Created 2026-11-20',
        'Updated 2026-11-20',
        'Related One contract for the client and the server',
      ])
    })

    test('Cmd+period closes the inspector, and the frame does not load again (FR-9, NFR-2)', async function (assert) {
      const { inspector } = await openPage()
      const frame = find('[data-test-page-frame]') as HTMLIFrameElement
      const win = frame.contentWindow as Window & { kbMark?: number }
      win.kbMark = 1
      await inspector.press('comments', 'Meta+.')
      await inspector.isOpen.should.equal(false)
      await new PageToolbarHarness(ember()).inspectorExpanded.should.equal('false')
      const now = find('[data-test-page-frame]') as HTMLIFrameElement
      assert.strictEqual((now.contentWindow as typeof win).kbMark, 1, 'the same document')
      await new PageToolbarHarness(ember()).toggleInspector()
      await inspector.isOpen.should.equal(true)
    })

    test('a click on a passage opens the Comments tab and marks its thread (FR-6)', async function () {
      kb.backend.seedThread({
        page: CODEGEN,
        anchor: { section: 'summary', exact: 'the schemas, the enums and the validators' },
        author: BEN,
        comments: [{ author: BEN, body: 'All three?' }],
      })
      kb.backend.seedThread({
        page: CODEGEN,
        anchor: { section: 'design', exact: 'one file for each kind of output' },
        author: BEN,
        comments: [{ author: BEN, body: 'One file each?' }],
      })
      const { inspector } = await openPage()
      await inspector.margin.threadCount.should.equal(2)
      await inspector.tabs.should.deep.equal(['Comments 2', 'Outline', 'Details'])
      await inspector.select('outline')
      await clickInPage('kind of output', { section: 'design' })
      await inspector.selected.should.equal('comments')
      await inspector.margin.focused.should.equal('one file for each kind of output')
    })

    test('with no thread, the Comments tab tells how to add one (FR-6)', async function () {
      const { inspector } = await openPage()
      await inspector.margin.empty.should.equal(
        'No open thread. Select text in the page to add a comment.',
      )
    })

    test('a related page of the Details tab opens, with its own inspector', async function (assert) {
      const { inspector } = await openPage()
      await inspector.select('details')
      await inspector.openRelated('One contract for the client and the server')
      await new PageViewHarness(ember()).title.should.equal(
        'One contract for the client and the server',
      )
      assert.strictEqual(currentURL(), `/ember-workbench/p/${ONE_CONTRACT}`)
      await inspector.select('outline')
      await inspector.outline.should.deep.equal(['Context', 'Decision'])
    })

    test('a link of the sidebar leaves the page, and the inspector goes away', async function (assert) {
      await openPage()
      await new WorkspaceSidebarHarness(ember()).go('Comments')
      assert.strictEqual(currentURL(), '/ember-workbench/comments')
      assert.strictEqual(find('[data-test-inspector]'), null)
      assert.strictEqual(find('.kb-aside'), null)
    })

    test('a page id that the index does not have shows no empty side panel', async function (assert) {
      await visit('/ember-workbench/p/millwork/prd/gone')
      const aside = find('.kb-aside')
      assert.true(aside === null || getComputedStyle(aside).display === 'none')
    })

    test('a comment that is not sent stays when the reader changes the tab', async function () {
      const { view, inspector } = await openPage()
      await selectInPage('the same contract', { section: 'summary' })
      await view.addComment()
      await inspector.margin.type('Half of a comment')
      await inspector.select('details')
      await inspector.select('comments')
      await inspector.margin.draft.should.equal('Half of a comment')
    })
  })

  module('comments off', function (hooks) {
    setupKb(hooks, { flags: { ...V2, 'kb.comments': false } })

    test('the inspector has no Comments tab', async function () {
      const { inspector } = await openPage()
      await inspector.tabs.should.deep.equal(['Outline', 'Details'])
      await inspector.selected.should.equal('outline')
    })

    test('the toolbar button still closes and opens the inspector (FR-9)', async function () {
      const { inspector } = await openPage()
      const toolbar = new PageToolbarHarness(ember())
      await toolbar.toggleInspector()
      await inspector.isOpen.should.equal(false)
      await toolbar.toggleInspector()
      await inspector.isOpen.should.equal(true)
    })
  })
})
