// A thread whose text is not in its section any more: the page changed in git. It stays on its
// section, with its quote struck out. Resolve it, or reopen it.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import ThreadCard from 'kb/components/thread-card'
import type CommentsService from 'kb/services/comments'
import { LoadThreads, Margin, live, liveSetup } from '../support.gts'
import { BEN, CODEGEN } from '../../fake/fixtures.ts'

class Outdated extends Component {
  @service declare comments: CommentsService

  get thread() {
    return this.comments.thread(live.ids['thread'] ?? '')
  }

  <template>
    {{#if this.thread}}
      <ThreadCard @thread={{this.thread}} @outdated={{true}} />
    {{/if}}
  </template>
}

export const story = {
  name: 'Comments/Thread, outdated',
  parameters: { order: 3 },
  setup: liveSetup(backend => ({
    // A text that the page does not have: the server makes the thread outdated.
    thread: backend.seedThread({
      page: CODEGEN,
      anchor: { section: 'goals', exact: 'The schemas are written by hand.' },
      author: BEN,
      comments: [{ author: BEN, body: 'Is this still true?' }],
    }),
  })),
}

export const template = <template>
  <Margin>
    <LoadThreads @page={{CODEGEN}}>
      <Outdated />
    </LoadThreads>
  </Margin>
</template>
