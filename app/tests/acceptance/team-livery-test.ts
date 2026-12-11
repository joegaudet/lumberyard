// The team livery in the workspace and in the pages of the frame (PRD Re-skin and Team Livery,
// FR-16, FR-17, FR-18), behind the flag `kb.team-livery`, which needs `kb.viewer-v2`.
import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { settled, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { setupKb } from '../helpers/kb.ts'
import { pageDocument } from '../helpers/frame.ts'
import { audit } from '../helpers/workspace.ts'
import { WorkspaceSidebarHarness } from '../harnesses/app.ts'
import { PageViewHarness } from '../harnesses/page.ts'
import { ACME_LIVERY, CODEGEN, ONE_CONTRACT, PNG_LOGO } from '../../fake/fixtures.ts'
import { LAYOUT_KEYS } from 'kb/services/layout'
import type LayoutService from 'kb/services/layout'

const root = () => document.documentElement
const token = (element: Element, name: string) =>
  getComputedStyle(element).getPropertyValue(name).trim()
const ON = { 'kb.viewer-v2': true, 'kb.team-livery': true }
const liveryRequests = (requests: string[]) => requests.filter(r => r.includes('/livery'))

module('Acceptance | team livery', function (hooks) {
  setupApplicationTest(hooks)

  module('the livery flag without the workspace', function (hooks) {
    const kb = setupKb(hooks, { flags: { 'kb.team-livery': true }, livery: ACME_LIVERY })

    test('the app does not read the livery, and keeps its colours', async function (assert) {
      await visit('/ember-workbench')
      assert.deepEqual(liveryRequests(kb.backend.requests), [])
      assert.strictEqual(token(root(), '--ly-accent'), '#8a5a2b')
    })
  })

  module('the workspace without the livery flag', function (hooks) {
    const kb = setupKb(hooks, { flags: { 'kb.viewer-v2': true }, livery: ACME_LIVERY })

    test('the sidebar shows Lumberyard, and the app does not read the livery', async function (assert) {
      await visit('/ember-workbench')
      await new WorkspaceSidebarHarness(ember()).brandName.should.equal('Lumberyard')
      assert.deepEqual(liveryRequests(kb.backend.requests), [])
      assert.strictEqual(token(root(), '--ly-accent'), '#8a5a2b')
    })
  })

  module('both flags on', function (hooks) {
    const kb = setupKb(hooks, { flags: ON, livery: ACME_LIVERY })

    test('the workspace uses the accent and the paper of the team in the light theme (FR-16)', async function (assert) {
      await visit('/ember-workbench')
      assert.strictEqual(token(root(), '--ly-accent'), '#2f5bd3')
      assert.strictEqual(token(root(), '--ly-paper'), '#f2f4f8')
      assert.true(
        token(root(), '--ly-highlight').includes('#2f5bd3'),
        'a highlight from the accent',
      )
      const sidebar = new WorkspaceSidebarHarness(ember())
      await sidebar.brandName.should.equal('Acme Labs')
      await sidebar.brandMark.should.equal('AL')
      await sidebar.brandLogo.should.equal(null)
    })

    test('in the dark theme, the active tree row uses the dark accent #8fb0ff (FR-16)', async function (assert) {
      localStorage.setItem(LAYOUT_KEYS.theme, 'dark')
      await visit(`/ember-workbench/p/${CODEGEN}`)
      const row = document.querySelector('.kb-tree--side [aria-current="page"]')
      assert.ok(row, 'the active row')
      assert.strictEqual(token(row as Element, '--ly-accent'), '#8fb0ff')
      assert.strictEqual(token(root(), '--ly-paper'), '#141416', 'the dark paper stays')
    })

    test('the page in the frame gets the accent and the paper of the team; the page file does not change (FR-17)', async function (assert) {
      await visit(`/ember-workbench/p/${CODEGEN}`)
      await new PageViewHarness(ember()).isReady.should.equal(true)
      const doc = await pageDocument()
      assert.strictEqual(token(doc.documentElement, '--accent'), '#2f5bd3')
      assert.strictEqual(token(doc.documentElement, '--paper'), '#f2f4f8')
      assert.strictEqual(doc.querySelectorAll('style').length, 1, 'no new element in the page')
      const html = kb.backend.html(CODEGEN) ?? ''
      assert.true(html.includes('--accent: #8a5a2b'), 'the published copy keeps its accent')
      assert.false(html.includes('#2f5bd3'))
    })

    test('a member sees a new accent on the next page load (FR-18)', async function (assert) {
      await visit(`/ember-workbench/p/${CODEGEN}`)
      assert.strictEqual(token(root(), '--ly-accent'), '#2f5bd3')
      kb.backend.livery = { ...ACME_LIVERY, accent: '#1d4ed8' }
      await visit(`/ember-workbench/p/${ONE_CONTRACT}`)
      assert.strictEqual(token(root(), '--ly-accent'), '#1d4ed8')
      await new PageViewHarness(ember()).isReady.should.equal(true)
      assert.strictEqual(token((await pageDocument()).documentElement, '--accent'), '#1d4ed8')
    })

    test('axe finds no violation on a page with the livery, in both themes', async function (assert) {
      await visit(`/ember-workbench/p/${CODEGEN}`)
      await new PageViewHarness(ember()).isReady.should.equal(true)
      const layout = this.owner.lookup('service:layout') as LayoutService
      assert.deepEqual(await audit(), [], 'light')
      layout.toggleTheme()
      await settled()
      assert.deepEqual(await audit(), [], 'dark')
    })
  })

  module('a team with a logo', function (hooks) {
    setupKb(hooks, { flags: ON, livery: { ...ACME_LIVERY, logo: PNG_LOGO } })

    test('the sidebar shows the logo as an img with the team name as its alt text (FR-16)', async function (assert) {
      await visit('/ember-workbench')
      const sidebar = new WorkspaceSidebarHarness(ember())
      await sidebar.brandLogo.should.equal('Acme Labs')
      await sidebar.brandMark.should.equal('')
      const img = document.querySelector('[data-test-brand-logo]')
      assert.strictEqual(img?.tagName, 'IMG')
    })
  })

  module('a team with no livery data', function (hooks) {
    const kb = setupKb(hooks, { flags: ON })

    test('the default livery keeps the brand and the colours of Lumberyard', async function (assert) {
      await visit('/ember-workbench')
      assert.true(liveryRequests(kb.backend.requests).length > 0)
      assert.strictEqual(token(root(), '--ly-accent'), '#8a5a2b')
      const sidebar = new WorkspaceSidebarHarness(ember())
      await sidebar.brandName.should.equal('Lumberyard')
      await sidebar.brandMark.should.equal('')
    })
  })
})
