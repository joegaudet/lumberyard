// One thread of a page, live on the in-page fake server, as Ana: her comment has Edit and Delete,
// Ben's does not. Reply, edit, delete, resolve and reopen all work.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import ThreadCard from 'kb/components/thread-card'
import type CommentsService from 'kb/services/comments'
import { LoadThreads, Margin, live, liveSetup } from '../support.gts'
import { ANA, BEN, CODEGEN } from '../../fake/fixtures.ts'

class Thread extends Component {
  @service declare comments: CommentsService

  get thread() {
    return this.comments.thread(live.ids['thread'] ?? '')
  }

  <template>
    {{#if this.thread}}
      <ThreadCard @thread={{this.thread}} />
    {{/if}}
  </template>
}

export const story = {
  name: 'Comments/Thread',
  parameters: { order: 2 },
  setup: liveSetup(backend => ({
    thread: backend.seedThread({
      page: CODEGEN,
      anchor: { section: 'goals', exact: 'The generated files are committed.' },
      author: BEN,
      comments: [
        { author: BEN, body: 'Do we commit the generated files, or make them in CI?' },
        { author: ANA, body: 'We commit them: a review then shows each change of the contract.' },
      ],
    }),
  })),
}

export const template = <template>
  <Margin>
    <LoadThreads @page={{CODEGEN}}>
      <Thread />
    </LoadThreads>
  </Margin>
</template>
