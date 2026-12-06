// The bar of the app: the brand, the links, the palette, the sync state, the inbox and the user.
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

export default class AppHeader extends Component {
  @service declare session: SessionService
  @service declare dovetail: DovetailService
  @service declare kb: KbService

  <template>
    <nav class="kb-nav" aria-label="Main" data-test-app-header>
      <LinkTo @route="index" class="kb-brand" data-test-brand>
        <img src="/logo.svg" alt="" width="28" height="28" />
        <span>Workbench <span class="wide-only">knowledge base</span></span>
      </LinkTo>
      <ul class="kb-links">
        <li><LinkTo @route="index" data-test-nav="pages">Pages</LinkTo></li>
        <Flag @key="kb.comments">
          <li><LinkTo @route="comments" data-test-nav="comments">Comments</LinkTo></li>
        </Flag>
        <Flag @key="kb.editing">
          <li><LinkTo @route="notes" data-test-nav="notes">Notes</LinkTo></li>
        </Flag>
      </ul>
      <div class="kb-tools">
        <Palette />
        {{#if this.session.signedIn}}
          <div class="kb-sync" data-test-sync>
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
      <div class="kb-dead-letters">
        <DeadLetters />
      </div>
    {{/if}}
  </template>
}
