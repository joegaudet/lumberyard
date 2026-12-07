import Component from '@glimmer/component'
import { service } from '@ember/service'
import { modifier } from 'ember-modifier'
import { AppShell } from '@ember-joinery/ember'
import AppHeader from 'kb/components/app-header'
import AppToasts from 'kb/components/app-toasts'
import WorkspaceSidebar from 'kb/components/workspace-sidebar'
import DemoNotice from 'kb/components/demo-notice'
import type FlagsService from 'kb/services/flags'
import type LayoutService from 'kb/services/layout'

export default class ApplicationTemplate extends Component {
  @service declare flags: FlagsService
  @service declare layout: LayoutService

  /** With the flag `kb.viewer-v2`: the livery marks on `<html>`, and the shortcuts. */
  workspace = modifier(() => this.layout.start(document.documentElement))

  <template>
    <DemoNotice />
    {{#if this.flags.viewerV2}}
      <span hidden {{this.workspace}}></span>
    {{/if}}
    <AppShell
      @name='kb'
      @fullscreen={{true}}
      @skipLinkLabel='Skip to the content'
      class='kb-shell'
      as |shell|
    >
      {{#if this.flags.viewerV2}}
        <shell.Sidebar @label='Team' id='kb-sidebar' class='kb-sidebar'>
          <WorkspaceSidebar />
        </shell.Sidebar>
      {{else}}
        <shell.Header class='kb-bar'>
          <AppHeader />
        </shell.Header>
      {{/if}}
      <shell.Main class='kb-main'>
        {{outlet}}
      </shell.Main>
    </AppShell>
    <AppToasts />
  </template>
}
