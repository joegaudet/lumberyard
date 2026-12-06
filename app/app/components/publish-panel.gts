// The publish of a note: its state, the pull request, the error, and the button. The publish
// chart (Switchyard, `PublishChart`) follows the `publish` of the record: none → pending → open →
// merged, or failed, with a retry. A publish while the pull request is open updates it.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { isDestroying } from '@ember/destroyable'
import { modifier } from 'ember-modifier'
import { Badge, Button } from '@ember-joinery/ember'
import { machine } from '@switchyard-ts/ember'
import { PublishChart, PublishFlow } from 'kb/lib/charts'
import { PublishState } from 'kb/lib/enums'
import type { Document } from 'kb/lib/records'
import type NotesService from 'kb/services/notes'
import type SessionService from 'kb/services/session'

export interface PublishPanelSignature {
  Element: HTMLElement
  Args: {
    note: Document
  }
}

/** The state, the pull request and the error of the `publish` of a record. */
type Facts = [string | undefined, string | null | undefined, string | null | undefined]

/** The text of the button in each state of the chart. */
const BUTTON: Record<string, string> = {
  none: 'Publish',
  pending: 'Publishing…',
  open: 'Update the pull request',
  merged: 'Publish again',
  failed: 'Retry',
}

export default class PublishPanel extends Component<PublishPanelSignature> {
  @service declare notes: NotesService
  @service declare session: SessionService

  chart = machine(this, new PublishChart())
  #followed = ''

  /** The state of the chart, with its label, badge and description (`PublishState`). */
  get state(): PublishState {
    return PublishState.valueFor(this.chart.state.value) ?? PublishState.None
  }

  get button(): string {
    return BUTTON[this.chart.state.value] ?? 'Publish'
  }

  get isPending(): boolean {
    return this.chart.matches(PublishFlow.Pending)
  }

  /**
   * Follows the `publish` of the record when it changes. After the render: a change of the chart
   * renders again.
   */
  follow = modifier((_element: HTMLElement, [state = 'none', prUrl, error]: Facts) => {
    const key = `${state}\n${prUrl ?? ''}\n${error ?? ''}`
    if (key === this.#followed) return
    this.#followed = key
    queueMicrotask(() => {
      if (!isDestroying(this)) this.chart.follow({ state, prUrl, error })
    })
  })

  publish = async (): Promise<void> => {
    if (this.chart.can['retry']) this.chart.retry()
    else if (this.chart.can['publish']) this.chart.publish()
    else return
    try {
      await this.notes.publish(this.args.note.id)
    } catch (error) {
      // The request did not go through: the record did not change, so the chart says it.
      this.chart.failed(error instanceof Error ? error.message : String(error))
    }
  }

  <template>
    <section
      class='kb-publish-panel'
      aria-labelledby='kb-publish-title'
      data-test-publish
      data-state={{this.chart.state.value}}
      {{this.follow @note.publish.state.value @note.publish.prUrl @note.publish.error}}
      ...attributes
    >
      <div class='kb-publish-head'>
        <h2 id='kb-publish-title' class='kb-margin-title'>Publish</h2>
        <Badge @variant={{this.state.badge}} class={{this.state.className}} data-test-publish-state>
          {{this.state.label}}
        </Badge>
      </div>
      <p
        class='kb-muted kb-publish-text'
        data-test-publish-description
      >{{this.state.description}}</p>
      {{#if this.chart.error}}
        <p class='kb-error' role='alert' data-test-publish-error>{{this.chart.error}}</p>
      {{/if}}
      <div class='kb-publish-actions'>
        {{#if this.session.canEdit}}
          <Button
            @variant={{if this.chart.error 'destructive' 'default'}}
            @size='sm'
            disabled={{this.isPending}}
            data-test-publish-button
            {{on 'click' this.publish}}
          >{{this.button}}</Button>
        {{/if}}
        {{#if this.chart.prUrl}}
          <a
            href={{this.chart.prUrl}}
            target='_blank'
            rel='noopener noreferrer'
            data-test-publish-pr
          >
            The pull request
          </a>
        {{/if}}
      </div>
    </section>
  </template>
}
