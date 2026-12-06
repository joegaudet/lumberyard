// The index of the knowledge base (`GET /api/index`), the tree and the search provider on it.
import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { defineIndex, defineScribe } from '@scribe-ts/core'
import type { SearchProvider } from '@scribe-ts/core'
import { local } from '@scribe-ts/local'
import { buildTree, searchDocs } from 'kb/lib/kb-index'
import type { IndexPage, IndexProject, KbIndex, SearchDoc, TreeProject } from 'kb/lib/kb-index'
import type ApiService from './api.ts'

/** The Scribe index of the pages and their sections. */
export const pagesIndex = defineIndex<SearchDoc>()({
  name: 'pages',
  searchable: ['title', 'pageTitle', 'summary', 'project'],
  facets: ['project', 'kind'],
})

export default class KbService extends Service {
  @service declare api: ApiService

  @tracked index: KbIndex | null = null
  @tracked error: string | null = null
  #loading: Promise<void> | undefined
  #search: SearchProvider | undefined
  #byId = new Map<string, IndexPage>()

  /** Loads the index once. */
  load(): Promise<void> {
    this.#loading ??= this.#load()
    return this.#loading
  }

  async #load(): Promise<void> {
    try {
      const index = await this.api.json<KbIndex>('/api/index')
      this.#byId = new Map(index.pages.map(page => [page.id, page]))
      this.#search = undefined
      this.index = index
      this.error = null
    } catch (error) {
      this.error = error instanceof Error ? error.message : String(error)
      this.#loading = undefined
    }
  }

  get name(): string {
    return this.index?.name ?? 'Knowledge base'
  }

  get projects(): IndexProject[] {
    return this.index?.projects ?? []
  }

  get pages(): IndexPage[] {
    return this.index?.pages ?? []
  }

  get tree(): TreeProject[] {
    return this.index ? buildTree(this.index) : []
  }

  page(id: string): IndexPage | undefined {
    return this.#byId.get(id)
  }

  project(slug: string): IndexProject | undefined {
    return this.projects.find(project => project.slug === slug)
  }

  /** The title of a page, or its id when the index does not have it. */
  pageTitle(id: string): string {
    return this.page(id)?.title ?? id
  }

  /** The title of a section of a page, or its id. */
  sectionTitle(pageId: string, sectionId: string | null | undefined): string {
    if (!sectionId) return 'Whole page'
    return this.page(pageId)?.sections.find(s => s.id === sectionId)?.title ?? sectionId
  }

  /** The in-browser search provider (Scribe local, MiniSearch) on the pages and sections. */
  get search(): SearchProvider {
    this.#search ??= defineScribe({
      pages: local({
        engine: 'minisearch',
        indexes: { pages: { schema: pagesIndex, docs: this.index ? searchDocs(this.index) : [] } },
      }),
    }).pages
    return this.#search
  }
}

declare module '@ember/service' {
  interface Registry {
    kb: KbService
  }
}
