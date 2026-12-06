import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type KbService from 'kb/services/kb'
import type { IndexPage } from 'kb/lib/kb-index'

export interface PageModel {
  id: string
  /** The page in the index, or undefined when the index has no page with this id. */
  page: IndexPage | undefined
}

/** `/p/<page id>`: a page of the index in the frame, with its comments. */
export default class PageRoute extends Route {
  @service declare kb: KbService

  queryParams = {
    section: { replace: true },
    thread: { replace: true },
  }

  model(params: { page_id: string }): PageModel {
    return { id: params.page_id, page: this.kb.page(params.page_id) }
  }
}
