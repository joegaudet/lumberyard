import { module, test } from 'qunit'
import { setupApplicationTest } from 'docs-app/tests/helpers'
import { visit } from '@ember/test-helpers'
import { ComponentHarness, role } from '@harnessed-ts/core'
import { ember } from '@harnessed-ts/ember'
import { a11yAudit } from 'ember-a11y-testing/test-support'
import { host } from 'kb/tests/harnesses/host.ts'

/** Kolay loads the prose of a page after the route. */
const PAGE_TIMEOUT = 15000

/** The main part of the guide: the prose of one page. */
class GuidePageHarness extends ComponentHarness {
  /** The first heading of the page, after the prose loads. */
  async title(): Promise<string> {
    const heading = this.elementBy(role('heading', { level: 1 }))
    await heading.waitFor('visible', { timeout: PAGE_TIMEOUT })
    return (await heading.text()).trim()
  }

  /** The number of copy buttons of the code samples, after the prose loads. */
  async copyButtons(): Promise<number> {
    await this.title()
    return this.elementBy(role('button', { name: 'Copy' })).count()
  }

  /** True when the page shows an error. */
  async hasError(): Promise<boolean> {
    return (await this.elementBy(role('alert')).count()) > 0
  }
}
host(GuidePageHarness, role('main'))

/**
 * Every guide page, as `<section>/<page>.md`, from docs-app/app/templates. A new page gets a
 * test when it exists, with no list to edit.
 */
const PAGES = Object.keys(
  import.meta.glob('../../app/templates/**/*.md', { query: '?raw', import: 'default' }),
)
  .map(path => path.replace('../../app/templates/', ''))
  .sort()

module('Acceptance | guide pages', function (hooks) {
  setupApplicationTest(hooks)

  for (const page of PAGES) {
    test(`${page} renders`, async function () {
      await visit(`/${page}`)
      const guide = new GuidePageHarness(ember())
      await guide.title.should.not.equal('')
      await guide.hasError.should.equal(false)
      await a11yAudit()
    })
  }

  test('a code sample has a copy button', async function () {
    await visit('/getting-started/run-locally')
    await new GuidePageHarness(ember()).copyButtons.should.equal(4) // the four code blocks of the page
  })

  test('the guide starts at the introduction', async function () {
    await visit('/')
    await new GuidePageHarness(ember()).title.should.equal('Introduction')
  })
})
