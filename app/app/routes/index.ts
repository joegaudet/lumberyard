import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type RouterService from '@ember/routing/router-service'
import type SessionService from 'kb/services/session'

/** `/`: the configured team. The server sends `/` there too (a link of the time before teams). */
export default class IndexRoute extends Route {
  @service declare router: RouterService
  @service declare session: SessionService

  beforeModel(): void {
    this.router.replaceWith('org.index', this.session.home)
  }
}
