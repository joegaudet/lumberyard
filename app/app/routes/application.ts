import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type FlagsService from 'kb/services/flags'
import type KbService from 'kb/services/kb'
import type SessionService from 'kb/services/session'

/** Loads the index, the user (and starts the live client) and the flags, before each route. */
export default class ApplicationRoute extends Route {
  @service declare kb: KbService
  @service declare session: SessionService
  @service declare flags: FlagsService

  async beforeModel(): Promise<void> {
    await Promise.all([this.kb.load(), this.session.load()])
    await this.flags.load()
  }
}
