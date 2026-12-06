import Route from '@ember/routing/route'
import { service } from '@ember/service'
import type Transition from '@ember/routing/transition'
import type ApiService from 'kb/services/api'
import type FlagsService from 'kb/services/flags'
import type KbService from 'kb/services/kb'
import { setOrg } from 'kb/lib/org'

export interface OrgModel {
  org: string
}

/**
 * `/<org>`: a team. It loads the index and the flags of the team. One load of the app shows one
 * team (the store, the rooms and the index are of that team): a change of team loads the app
 * again, at the new team.
 */
export default class OrgRoute extends Route {
  @service declare api: ApiService
  @service declare kb: KbService
  @service declare flags: FlagsService

  #org: string | null = null

  async model(params: { org: string }, transition: Transition): Promise<OrgModel> {
    if (this.#org !== null && this.#org !== params.org) {
      transition.abort()
      this.api.reload(`/${encodeURIComponent(params.org)}`)
      return { org: this.#org }
    }
    this.#org = params.org
    setOrg(params.org)
    await this.kb.load()
    await this.flags.load()
    return { org: params.org }
  }
}
