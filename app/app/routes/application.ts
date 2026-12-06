import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type SessionService from 'kb/services/session'

/** Loads the user (and starts the live client) before each route. The `org` route loads a team. */
export default class ApplicationRoute extends Route {
  @service declare session: SessionService

  async beforeModel(): Promise<void> {
    await this.session.load()
  }
}
