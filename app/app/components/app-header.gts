// The bar of the app: the brand, the team, the links, the palette, the sync state, the inbox and
// the user.
// It is the dark Workbench bar (BRAND.md, section 2) in both themes.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Flag } from '@benchdog-ts/ember'
import { ConnectionBadge, DeadLetters, SyncStatus } from '@dovetail-ts/ember'
import type { DovetailService } from '@dovetail-ts/ember'
import type SessionService from 'kb/services/session'
import type KbService from 'kb/services/kb'
import Palette from './palette.gts'
import InboxMenu from './inbox-menu.gts'
import UserMenu from './user-menu.gts'
import SignIn from './sign-in.gts'
import TeamMenu from './team-menu.gts'
import { currentOrg } from 'kb/lib/org'
import config from 'kb/config/environment'

// Under the root URL of the build: the demo of the site is at /lumberyard/demo/.
const LOGO = `${config.rootURL}logo.svg`

export default class AppHeader extends Component {
  @service declare session: SessionService
  @service declare dovetail: DovetailService
  @service declare kb: KbService

  /** The current team: the links of the bar go to its routes. */
  get org(): string {
    return currentOrg()
  }

  <template>
    <nav class='kb-nav' aria-label='Main' data-test-app-header>
      <LinkTo @route='org.index' @model={{this.org}} class='kb-brand' data-test-brand>
        <img src={{LOGO}} alt='' width='28' height='28' />
        <span>Lumberyard</span>
      </LinkTo>
      {{#if this.session.signedIn}}
        <TeamMenu />
      {{/if}}
      <ul class='kb-links'>
        <li><LinkTo @route='org.index' @model={{this.org}} data-test-nav='pages'>Pages</LinkTo></li>
        <Flag @key='kb.comments'>
          <li><LinkTo
              @route='comments'
              @model={{this.org}}
              data-test-nav='comments'
            >Comments</LinkTo></li>
        </Flag>
        <Flag @key='kb.editing'>
          <li><LinkTo @route='notes' @model={{this.org}} data-test-nav='notes'>Notes</LinkTo></li>
        </Flag>
      </ul>
      <div class='kb-tools'>
        <Palette />
        {{#if this.session.signedIn}}
          <div class='kb-sync' data-test-sync>
            <ConnectionBadge />
            <SyncStatus />
          </div>
          {{#if this.session.inbox}}
            <InboxMenu @inbox={{this.session.inbox}} />
          {{/if}}
          <UserMenu />
        {{else if this.session.signedOut}}
          <SignIn />
        {{/if}}
      </div>
    </nav>
    {{#if this.dovetail.deadLetters.length}}
      <div class='kb-dead-letters'>
        <DeadLetters />
      </div>
    {{/if}}
  </template>
}
