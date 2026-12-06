// The comment margin of a page: who reads the page (presence), the form of a new thread, and the
// threads by section, in the order of the sections in the page.
import type { TOC } from '@ember/component/template-only'
import { on } from '@ember/modifier'
import { Button } from '@ember-joinery/ember'
import { AvatarStack, Typing } from '@dovetail-ts/ember'
import type { PresenceSource } from '@dovetail-ts/ember'
import type { Anchor } from 'kb/lib/anchor'
import type { CommentThread } from 'kb/lib/records'
import CommentComposer from './comment-composer.gts'
import ThreadCard from './thread-card.gts'

/** A thread with where it is in the page now. */
export interface PlacedThread {
  /** The id of the thread (the key of the list). */
  id: string
  thread: CommentThread
  /** True when the anchor text is not in the page now. */
  outdated: boolean
  /** The DOM range of the anchor text in the page, when it is there. */
  range: Range | null
  /** Where the anchor text starts in the text of its section, for the order. */
  start: number
}

/** The threads of one section (or of the whole page, `id: null`). */
export interface MarginGroup {
  id: string | null
  title: string
  threads: PlacedThread[]
}

export interface CommentMarginSignature {
  Element: HTMLElement
  Args: {
    groups: MarginGroup[]
    /** The number of open threads, and of resolved ones. */
    openCount: number
    resolvedCount: number
    showResolved: boolean
    onToggleResolved: () => void
    /** The thread of `?thread=`. */
    focused: string | null
    onFocus: (threadId: string) => void
    /** The readers of the page, or null with no live client. */
    presence: PresenceSource | null
    /** The text of a new thread, while the first comment is written. */
    draft: Anchor | null
    onSubmitDraft: (body: string) => unknown
    onCancelDraft: () => void
    onTyping: () => void
    /** Why the margin has no threads: signed out, an error. */
    notice: string | null
    loading: boolean
  }
}

const isFocused = (focused: string | null, thread: CommentThread) => focused === thread.id

const CommentMargin: TOC<CommentMarginSignature> = <template>
  <aside class='kb-margin' aria-label='Comments' data-test-margin ...attributes>
    <header class='kb-margin-head'>
      <h2 class='kb-margin-title'>
        Comments
        <span class='kb-muted' data-test-margin-count>{{@openCount}} open</span>
      </h2>
      {{#if @presence}}
        <AvatarStack @presence={{@presence}} @max={{4}} class='kb-margin-people' />
      {{/if}}
    </header>
    {{#if @presence}}
      <Typing @presence={{@presence}} class='kb-margin-typing' />
    {{/if}}

    {{#if @notice}}
      <p class='kb-muted kb-margin-notice' data-test-margin-notice>{{@notice}}</p>
    {{/if}}

    {{#if @draft}}
      <section class='kb-thread kb-thread--draft' aria-label='New thread' data-test-new-thread>
        <p class='kb-thread-quote'><q>{{@draft.exact}}</q></p>
        <CommentComposer
          @name='new-thread'
          @label='Comment'
          @submitLabel='Comment'
          @placeholder='Write a comment'
          @onSubmit={{@onSubmitDraft}}
          @onCancel={{@onCancelDraft}}
          @onTyping={{@onTyping}}
        />
      </section>
    {{/if}}

    {{#each @groups key='title' as |group|}}
      <section
        class='kb-margin-group'
        aria-label={{group.title}}
        data-test-margin-group={{if group.id group.id 'page'}}
      >
        <h3 class='kb-margin-section' data-test-margin-section>{{group.title}}</h3>
        {{#each group.threads key='id' as |placed|}}
          <ThreadCard
            @thread={{placed.thread}}
            @outdated={{placed.outdated}}
            @focused={{isFocused @focused placed.thread}}
            @onFocus={{@onFocus}}
            @onTyping={{@onTyping}}
          />
        {{/each}}
      </section>
    {{else}}
      {{#unless @loading}}
        {{#unless @notice}}
          <p class='kb-muted kb-margin-empty' data-test-margin-empty>
            No open thread. Select text in the page to add a comment.
          </p>
        {{/unless}}
      {{/unless}}
    {{/each}}

    {{#if @resolvedCount}}
      <Button
        @variant='ghost'
        @size='sm'
        class='kb-margin-toggle'
        aria-pressed={{if @showResolved 'true' 'false'}}
        data-test-show-resolved
        {{on 'click' @onToggleResolved}}
      >
        {{if @showResolved 'Hide' 'Show'}}
        resolved ({{@resolvedCount}})
      </Button>
    {{/if}}
  </aside>
</template>

export default CommentMargin
