// The home page: the tree of the index and the search.
import { ComponentHarness, testId, text } from '@harnessed-ts/core'
import { host } from './host.ts'

/** The tree: projects, groups and pages nested by parent (`components/page-tree.gts`). */
export class PageTreeHarness extends ComponentHarness {
  /** The names of the projects, with their page counts. */
  async projects(): Promise<string[]> {
    return (await this.elementBy(testId('tree-project-name')).texts()).map(t =>
      t.replace(/\s+/g, ' ').trim(),
    )
  }

  /** The titles of the groups. */
  async groups(): Promise<string[]> {
    return this.elementBy(testId('tree-group-title')).texts()
  }

  /** The title of each page, in the order of the tree. A child page starts with `↳ `. */
  async pages(): Promise<string[]> {
    const items = await this.elementBy(testId('tree-page-title')).all()
    return Promise.all(
      items.map(async item => {
        const depth = Number(await item.attribute('data-depth'))
        return `${depth > 0 ? '↳ ' : ''}${(await item.text()).trim()}`
      }),
    )
  }

  /** Opens a page by its title. */
  async open(title: string): Promise<void> {
    await this.elementBy(text(title)).click()
  }

  /** The title of the page with `aria-current="page"`, or null (the tree of the sidebar). */
  async active(): Promise<string | null> {
    // Each link has one title, so the two lists have the same order.
    const current = await this.elementBy(testId('tree-link')).map(l => l.attribute('aria-current'))
    const titles = await this.elementBy(testId('tree-page-title')).texts()
    const index = current.indexOf('page')
    return index < 0 ? null : (titles[index]?.trim() ?? null)
  }

  /** The `aria-expanded` of the disclosure button of a project. */
  async expanded(project: string): Promise<string | null> {
    return this.elementBy(testId('tree-toggle'))
      .nth(await this.#indexOf(project))
      .attribute('aria-expanded')
  }

  /** Clicks the disclosure button of a project. */
  async toggle(project: string): Promise<void> {
    await this.elementBy(testId('tree-toggle'))
      .nth(await this.#indexOf(project))
      .click()
  }

  /** True when the page with this title shows. */
  async shows(title: string): Promise<boolean> {
    const titles = await this.elementBy(testId('tree-page-title')).all()
    for (const item of titles) if ((await item.text()).trim() === title) return item.isVisible()
    return false
  }

  async #indexOf(project: string): Promise<number> {
    const slugs = await this.elementBy(testId('tree-toggle')).map(b =>
      b.attribute('data-test-tree-toggle'),
    )
    const index = slugs.indexOf(project)
    if (index < 0) throw new Error(`The tree has no project ${project}.`)
    return index
  }
}
host(PageTreeHarness, testId('tree'))

/** The recent changes of the home page in the workspace (FR-8). */
export class RecentChangesHarness extends ComponentHarness {
  /** Each change, as `Page title: change`. */
  async changes(): Promise<string[]> {
    return (await this.elementBy(testId('recent-change')).texts()).map(t =>
      t.replace(/\s+/g, ' ').trim(),
    )
  }
}
host(RecentChangesHarness, testId('recent-changes'))

/** The search of the pages and their sections (`components/page-search.gts`). */
export class PageSearchHarness extends ComponentHarness {
  async search(query: string): Promise<void> {
    await this.elementBy(testId('search-input')).fill(query)
  }

  /** The title of each hit. */
  async titles(): Promise<string[]> {
    return (await this.elementBy(testId('search-title')).texts()).map(t => t.trim())
  }

  /** The page title of each section hit. */
  async pageTitles(): Promise<string[]> {
    return (await this.elementBy(testId('search-page')).texts()).map(t => t.trim())
  }

  /** True when the search says that nothing matches. */
  async isEmpty(): Promise<boolean> {
    return (await this.elementBy(text('No page or section matches.')).count()) > 0
  }

  /** Opens the first hit with this title. */
  async open(title: string): Promise<void> {
    const index = (await this.titles()).indexOf(title)
    if (index < 0) throw new Error(`No hit has the title ${title}.`)
    await this.elementBy(testId('search-title')).nth(index).click()
  }
}
host(PageSearchHarness, testId('search'))
