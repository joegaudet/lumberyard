// A page of the index: the head, the frame, and the page inside the frame.
import { ComponentHarness, testId, text } from '@harnessed-ts/core'
import { host } from './host.ts'

/**
 * The page in the frame (the fake server's page: `fake/fixtures.ts`). It shows the embed
 * messages that it got from the app, and it has links.
 */
export class FramePageHarness extends ComponentHarness {
  /** The theme that the app sent, or null. */
  async theme(): Promise<string | null> {
    return this.elementBy(testId('frame-state')).attribute('data-theme')
  }

  /** The section of the last `go` that the app sent, or null. */
  async went(): Promise<string | null> {
    return this.elementBy(testId('frame-state')).attribute('data-go')
  }

  /** Clicks a link of the page. */
  async clickLink(label: string): Promise<void> {
    await this.elementBy(text(label)).click()
  }
}
host(FramePageHarness, testId('frame-page'))

/** `/p/<page id>` (`components/page-view.gts`). */
export class PageViewHarness extends ComponentHarness {
  async title(): Promise<string> {
    return (await this.elementBy(testId('page-title')).text()).trim()
  }

  /** The page id of the view. */
  async pageId(): Promise<string | null> {
    return this.self.attribute('data-test-page-view')
  }

  /** True when the page in the frame said `ready`. */
  async isReady(): Promise<boolean> {
    return (await this.elementBy(testId('page-frame-box')).attribute('data-ready')) === 'true'
  }

  /** The notice over the frame (a link to no page), or ''. */
  async notice(): Promise<string> {
    const notice = this.elementBy(testId('frame-notice'))
    return (await notice.count()) ? (await notice.text()).trim() : ''
  }

  /** The page inside the frame. */
  get frame(): FramePageHarness {
    return this.childHarness(FramePageHarness, { frame: testId('page-frame') })
  }
}
host(PageViewHarness, testId('page-view'))

/** The view of a page id that the index does not have. */
export class MissingPageHarness extends ComponentHarness {
  async text(): Promise<string> {
    return (await this.self.text()).replace(/\s+/g, ' ').trim()
  }
}
host(MissingPageHarness, testId('page-missing'))
