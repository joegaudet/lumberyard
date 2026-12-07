import Component from '@glimmer/component'
import { service } from '@ember/service'
import { modifier } from 'ember-modifier'
import { waitForPromise } from '@ember/test-waiters'
import type RouterService from '@ember/routing/router-service'
import { on } from '@ember/modifier'
import { AppShell, Button, Icon } from '@ember-joinery/ember'
import { PANEL_LEFT } from 'kb/lib/icons'
import { NARROW } from 'kb/services/layout'
import AppHeader from 'kb/components/app-header'
import AppToasts from 'kb/components/app-toasts'
import WorkspaceSidebar from 'kb/components/workspace-sidebar'
import DemoNotice from 'kb/components/demo-notice'
import type FlagsService from 'kb/services/flags'
import type LayoutService from 'kb/services/layout'

export default class ApplicationTemplate extends Component {
  @service declare flags: FlagsService
  @service declare layout: LayoutService
  @service declare router: RouterService

  /** The data attributes of the shell in the workspace: narrow, and the open drawer. */
  get narrow(): '' | undefined {
    return this.flags.viewerV2 && this.layout.narrow ? '' : undefined
  }

  get drawer(): string | undefined {
    return (this.narrow !== undefined && this.layout.drawer) || undefined
  }

  /** Tells the layout when the shell (the parent) is less than 768px wide (NFR-3). */
  watchWidth = modifier((marker: HTMLElement) => {
    const element = marker.parentElement
    if (!element) return
    let frame = 0
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const narrow = entry.contentRect.width < NARROW
      // The change waits for the next frame: a change of layout in the callback of the observer
      // makes the browser report a loop.
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => this.layout.setNarrow(narrow))
    })
    observer.observe(element)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  })

  /** The page route has the inspector in the Aside region. */
  get onPage(): boolean {
    return this.router.currentRouteName === 'page'
  }

  /**
   * Gives the Aside region to the page, which renders its inspector in it. The page reads the
   * element in its render, so the change waits for the end of the render.
   */
  inspectorHost = modifier((element: HTMLElement) => {
    const later = (change: () => void) => void waitForPromise(Promise.resolve().then(change))
    later(() => (this.layout.inspectorHost = element))
    return () =>
      later(() => {
        if (this.layout.inspectorHost === element) this.layout.inspectorHost = null
      })
  })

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
      data-narrow={{this.narrow}}
      data-drawer={{this.drawer}}
      data-test-workspace={{if this.flags.viewerV2 'true'}}
      as |shell|
    >
      {{#if this.flags.viewerV2}}
        <span hidden {{this.watchWidth}}></span>
      {{/if}}
      {{#if this.flags.viewerV2}}
        <shell.Sidebar @label='Team' id='kb-sidebar' class='kb-sidebar'>
          <WorkspaceSidebar />
        </shell.Sidebar>
      {{else}}
        <shell.Header class='kb-bar'>
          <AppHeader />
        </shell.Header>
      {{/if}}
      {{! The page under an open drawer is inert: no focus and no click go to it. }}
      <shell.Main class='kb-main' inert={{if this.drawer true}}>
        {{#if this.flags.viewerV2}}
          {{! Less than 768px wide, the sidebar is a drawer: this button opens it. }}
          <div class='kb-menu-bar'>
            <Button
              @variant='ghost'
              @size='icon'
              class='kb-menu'
              aria-controls='kb-sidebar'
              aria-expanded={{if this.layout.sidebarShown 'true' 'false'}}
              aria-label='Open the sidebar'
              data-test-menu
              {{on 'click' this.layout.toggleSidebar}}
            >
              <Icon @icon={{PANEL_LEFT}} @size={{16}} />
            </Button>
          </div>
        {{/if}}
        {{outlet}}
      </shell.Main>
      {{#if this.flags.viewerV2}}
        {{#if this.onPage}}
          <shell.Aside
            @label='Side panel'
            id='kb-inspector'
            class='kb-aside'
            data-state={{if this.layout.inspectorShown 'open' 'closed'}}
            {{this.inspectorHost}}
          />
        {{/if}}
      {{/if}}
      {{! It is fixed, out of the grid of the shell. }}
      {{#if this.drawer}}
        {{! A click out of the drawer closes it. Esc closes it too (LayoutService). }}
        <div
          class='kb-backdrop'
          aria-hidden='true'
          data-test-backdrop
          {{on 'click' this.layout.closeDrawer}}
        ></div>
      {{/if}}
    </AppShell>
    <AppToasts />
  </template>
}
