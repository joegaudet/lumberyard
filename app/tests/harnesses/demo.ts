// The notice of the demo of the site (`components/demo-notice.gts`), with its person switch.
import { ComponentHarness, role, testId } from '@harnessed-ts/core'
import { host } from './host.ts'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

export class DemoNoticeHarness extends ComponentHarness {
  async title(): Promise<string> {
    return clean(await this.elementBy(testId('demo-title')).text())
  }

  async description(): Promise<string> {
    return clean(await this.elementBy(testId('demo-description')).text())
  }

  /** The names in the person switch. */
  async people(): Promise<string[]> {
    return (await this.elementBy(testId('demo-person')).texts()).map(clean)
  }

  /** The login of the person that the app shows now, or null. */
  async person(): Promise<string | null> {
    const items = this.elementBy(testId('demo-person'))
    for (let i = 0; i < (await items.count()); i++) {
      const item = items.nth(i)
      if ((await item.attribute('aria-checked')) === 'true')
        return item.attribute('data-test-demo-person')
    }
    return null
  }

  /** Shows the app as the person with this name, as `Ben Okafor`. */
  async switchTo(name: string): Promise<void> {
    await this.elementBy(role('radio', { name })).click()
  }
}
host(DemoNoticeHarness, testId('demo-notice'))
