// The sidebar of the workspace (PRD FR-2, FR-7): it takes the place of the bar, and collapses
// to an icon rail. The tests of the parts of the bar (flags, inbox, teams) run with it too.
import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, find, settled, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { setupKb } from '../helpers/kb.ts'
import { computed } from '../helpers/workspace.ts'
import { TeamListHarness, TeamMenuHarness, WorkspaceSidebarHarness } from '../harnesses/app.ts'
import { PageViewHarness } from '../harnesses/page.ts'
import { CODEGEN } from '../../fake/fixtures.ts'
import { LAYOUT_KEYS } from 'kb/services/layout'
import type LayoutService from 'kb/services/layout'

const V2 = { 'kb.viewer-v2': true }

module('Acceptance | workspace sidebar', function (hooks) {
  setupApplicationTest(hooks)

  module('signed in', function (hooks) {
    setupKb(hooks, { flags: V2 })

    test('the sidebar has the links, the user and the sync state, and the app has no bar', async function (assert) {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      await side.links.should.deep.equal(['Pages', 'Comments', 'Notes'])
      await side.user.should.equal('Ana Lima')
      await side.hasSync.should.equal(true)
      await side.hasInbox.should.equal(true)
      assert.strictEqual(find('[data-test-app-header]'), null, 'the app has no bar')
      assert.strictEqual(
        computed('.kb-sidebar', 'background-color'),
        'rgb(244, 243, 240)',
        'the sidebar has the --ly-paper colour (FR-1)',
      )
    })

    test('the team switcher of the sidebar is the team menu', async function () {
      await visit('/ember-workbench')
      await new TeamMenuHarness(ember()).name.should.equal('Ember Workbench')
      await new TeamMenuHarness(ember()).open()
      await new TeamListHarness(ember()).current.should.equal('ember-workbench')
    })

    test('the collapse button makes an icon rail, and its links still work (FR-2)', async function (assert) {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      await side.expanded.should.equal('true')
      await side.toggle()
      await side.isCollapsed.should.equal(true)
      await side.expanded.should.equal('false')
      await side.go('Comments')
      assert.strictEqual(currentURL(), '/ember-workbench/comments')
    })

    test('a collapsed sidebar stays collapsed on the next visit (FR-2)', async function (assert) {
      await visit('/ember-workbench')
      await new WorkspaceSidebarHarness(ember()).toggle()
      assert.strictEqual(localStorage.getItem(LAYOUT_KEYS.sidebar), 'closed')
      await visit('/ember-workbench/notes')
      await new WorkspaceSidebarHarness(ember()).isCollapsed.should.equal(true)
    })

    test('Ctrl+B collapses and opens the sidebar (FR-2)', async function () {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      await side.press('Control+b')
      await side.isCollapsed.should.equal(true)
      await side.press('Control+b')
      await side.isCollapsed.should.equal(false)
    })

    test('the sidebar moves in 200 ms or less, and the page in the frame does not load again (NFR-2)', async function (assert) {
      await visit(`/ember-workbench/p/${CODEGEN}`)
      await new PageViewHarness(ember()).isReady.should.equal(true)
      const frame = find('[data-test-page-frame]') as HTMLIFrameElement
      const win = frame.contentWindow as Window & { kbMark?: number }
      win.kbMark = 1
      const side = new WorkspaceSidebarHarness(ember())
      await side.toggle()
      await side.isCollapsed.should.equal(true)
      await side.toggle()
      const now = find('[data-test-page-frame]') as HTMLIFrameElement
      assert.strictEqual(now, frame, 'the same frame')
      assert.strictEqual((now.contentWindow as typeof win).kbMark, 1, 'the same document')
      const duration = parseFloat(computed('.kb-side', 'transition-duration'))
      assert.true(duration <= 0.2, `the transition is ${duration}s`)
    })

    test('Ctrl+period does nothing on the home page, where no inspector is', async function (assert) {
      await visit('/ember-workbench')
      await new WorkspaceSidebarHarness(ember()).press('Control+.')
      assert.strictEqual(localStorage.getItem(LAYOUT_KEYS.inspector), null)
    })

    test('the user menu and the search have names that start with their visible text', async function () {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      await side.hasNamedButton(/^Search ⌘K/).should.equal(true)
      await side.hasNamedButton(/^(AL )?Account of Ana Lima$/).should.equal(true)
    })

    test('the theme button changes the theme, and the choice stays (FR-7)', async function (assert) {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      const layout = this.owner.lookup('service:layout') as LayoutService
      const other = layout.theme === 'dark' ? 'light' : 'dark'
      await side.themeLabel.should.equal(`Use the ${other} theme`)
      await side.toggleTheme()
      await settled()
      assert.strictEqual(document.documentElement.dataset['theme'], other)
      assert.strictEqual(localStorage.getItem(LAYOUT_KEYS.theme), other)
    })
  })

  module('signed out', function (hooks) {
    setupKb(hooks, { me: null, flags: V2 })

    test('the sidebar has the sign-in, and no inbox and no user', async function () {
      await visit('/ember-workbench')
      const side = new WorkspaceSidebarHarness(ember())
      await side.canSignIn.should.equal(true)
      await side.hasInbox.should.equal(false)
      await side.user.should.equal('')
    })
  })
})
