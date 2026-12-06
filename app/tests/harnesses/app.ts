// The bar of the app, the routes that a flag turns off, and the open comments.
import { ComponentHarness, role, testId } from '@harnessed-ts/core'
import { InboxButtonHarness, InboxHarness } from '@dovetail-ts/test-support'
import { harnessOf, host } from './host.ts'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The bar of the app (`components/app-header.gts`). */
export class AppHeaderHarness extends ComponentHarness {
  /** The links of the bar, as `Pages`, `Comments`, `Notes`. */
  async links(): Promise<string[]> {
    return (await this.elementBy(testId('nav')).texts()).map(clean)
  }

  async go(link: 'Pages' | 'Comments' | 'Notes'): Promise<void> {
    await this.elementBy(role('link', { name: link })).click()
  }

  /** The inbox button, with the unread count. */
  get inboxButton(): InboxButtonHarness {
    return this.childHarness(harnessOf(InboxButtonHarness))
  }

  async hasInbox(): Promise<boolean> {
    return (await this.elementBy(testId('inbox-button')).count()) > 0
  }

  /** Opens the inbox, and gives its panel (in a popover, out of the bar). */
  async openInbox(): Promise<void> {
    await this.inboxButton.click()
  }
}
host(AppHeaderHarness, testId('app-header'))

/** The popover of the inbox: Dovetail's inbox panel in it. */
export class InboxPopoverHarness extends ComponentHarness {
  get inbox(): InboxHarness {
    return this.childHarness(harnessOf(InboxHarness))
  }
}
host(InboxPopoverHarness, testId('inbox'))

/** The view of a route whose feature is off, or that needs a user. */
export class FeatureOffHarness extends ComponentHarness {
  async title(): Promise<string> {
    return clean(await this.elementBy(testId('feature-off-title')).text())
  }

  /** `comments` or `notes`. */
  async feature(): Promise<string | null> {
    return this.self.attribute('data-test-feature')
  }
}
host(FeatureOffHarness, testId('feature-off'))

/** `/comments`: the filters over the grid of the threads. The grid has `GridHarness`. */
export class OpenCommentsHarness extends ComponentHarness {
  /** `active` (not resolved), `open`, `outdated`, `resolved` or `all`. */
  async filterState(state: string): Promise<void> {
    await this.elementBy(testId('comments-state')).selectOption(state)
  }

  async filterText(text: string): Promise<void> {
    await this.elementBy(testId('comments-query')).fill(text)
  }

  /** `3 threads`. */
  async total(): Promise<string> {
    return clean(await this.elementBy(testId('comments-count')).text())
  }

  async isEmpty(): Promise<boolean> {
    return (await this.elementBy(testId('comments-empty')).count()) > 0
  }

  /** The thread id of each row, in the order of the grid. */
  async threadIds(): Promise<(string | null)[]> {
    return this.elementBy(testId('comments-open')).map(link =>
      link.attribute('data-test-comments-open'),
    )
  }

  /** Opens the page of the thread of the row at `index`, with the link of the row. */
  async open(index: number): Promise<void> {
    await this.elementBy(testId('comments-open')).nth(index).click()
  }
}
host(OpenCommentsHarness, testId('open-comments'))
