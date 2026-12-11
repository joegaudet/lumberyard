// The home page: the tree of the index, and the search over the pages and their sections.
import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, find, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { setupKb } from '../helpers/kb.ts'
import { PageSearchHarness, PageTreeHarness } from '../harnesses/home.ts'
import { PageViewHarness } from '../harnesses/page.ts'
import { OFFLINE, ONE_CONTRACT } from '../../fake/fixtures.ts'

module('Acceptance | home', function (hooks) {
  setupApplicationTest(hooks)
  setupKb(hooks)

  test('the header names the app Lumberyard', async function (assert) {
    await visit('/ember-workbench')
    const brand = find('[data-test-brand]')
    assert.strictEqual(brand?.textContent?.replace(/\s+/g, ' ').trim(), 'Lumberyard')
    assert.strictEqual(brand?.getAttribute('href'), '/ember-workbench')
  })

  test('the tree shows each project, its groups, and the pages nested by parent', async function () {
    await visit('/ember-workbench')
    const tree = new PageTreeHarness(ember())
    await tree.projects.should.deep.equal(['Millwork 2 pages', 'Dovetail 1 page'])
    await tree.groups.should.deep.equal(['Codegen', 'Sync'])
    await tree.pages.should.deep.equal([
      'Codegen from one contract',
      '↳ One contract for the client and the server',
      'Offline writes that always arrive',
    ])
  })

  test('a page of the tree opens in the page view', async function (assert) {
    await visit('/ember-workbench')
    await new PageTreeHarness(ember()).open('One contract for the client and the server')
    const view = new PageViewHarness(ember())
    await view.title.should.equal('One contract for the client and the server')
    assert.strictEqual(currentURL(), `/ember-workbench/p/${ONE_CONTRACT}`)
  })

  test('the search finds a page by the title of one of its sections', async function (assert) {
    await visit('/ember-workbench')
    const search = new PageSearchHarness(ember())
    await search.search('write queue')
    await search.titles.should.include('The write queue')
    await search.pageTitles.should.include('Offline writes that always arrive')
    await search.open('The write queue')
    const view = new PageViewHarness(ember())
    await view.title.should.equal('Offline writes that always arrive')
    assert.strictEqual(currentURL(), `/ember-workbench/p/${OFFLINE}?section=queue`)
    await view.isReady.should.equal(true)
    await view.frame.went.should.equal('queue')
  })

  test('the search says when nothing matches', async function () {
    await visit('/ember-workbench')
    const search = new PageSearchHarness(ember())
    await search.search('zzzzqqq')
    await search.isEmpty.should.equal(true)
  })
})
