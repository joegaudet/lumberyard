// Offline: a reply that Ana writes with no network shows at once and waits in the queue
// (IndexedDB). The bar says so. Turn "Online" on: the queue goes to the server, and the bar says
// "Saved".
import Component from '@glimmer/component'
import type Owner from '@ember/owner'
import { service } from '@ember/service'
import { modifier } from 'ember-modifier'
import { createStoryProps } from '@jig-ts/ember'
import { ConnectionBadge, SyncStatus } from '@dovetail-ts/ember'
import ThreadCard from 'kb/components/thread-card'
import type CommentsService from 'kb/services/comments'
import { LoadThreads, Margin, live, liveSetup } from '../support.gts'
import { BEN, CODEGEN } from '../../fake/fixtures.ts'

const props = createStoryProps({
  online: { type: 'boolean', label: 'Online', defaultValue: false },
})

class Offline extends Component {
  @service declare comments: CommentsService

  constructor(owner: Owner, args: object) {
    super(owner, args)
    const id = live.ids['thread']
    if (id) void this.comments.reply(id, 'Written offline: it waits in the queue.')
  }

  get thread() {
    return this.comments.thread(live.ids['thread'] ?? '')
  }

  network = modifier((_element: HTMLElement, [online]: [boolean]) => {
    live.backend?.network.set(online)
  })

  <template>
    <div {{this.network props.online}}>
      <div class='kb-bar kb-sync' style='padding: 0.5rem 1rem; color: #f8fafc'>
        <ConnectionBadge />
        <SyncStatus />
      </div>
      {{#if this.thread}}
        <ThreadCard @thread={{this.thread}} />
      {{/if}}
    </div>
  </template>
}

export const story = {
  name: 'Live/Offline',
  props,
  parameters: { order: 7 },
  setup: liveSetup(backend => {
    backend.network.set(false)
    return {
      thread: backend.seedThread({
        page: CODEGEN,
        anchor: { section: 'goals', exact: 'The generated files are committed.' },
        author: BEN,
        comments: [{ author: BEN, body: 'Do we commit them?' }],
      }),
    }
  }),
}

export const template = <template>
  <Margin>
    <LoadThreads @page={{CODEGEN}}>
      <Offline />
    </LoadThreads>
  </Margin>
</template>
