// The form of a comment (Formwright): a new thread, a reply, or the edit of a comment. The body
// is 1 to 10000 characters. Each change tells the presence of the room that the user types.
import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { on } from '@ember/modifier'
import { Button } from '@ember-joinery/ember'
import { Form } from '@ember-formwright/ember'
import { commentValidator } from 'kb/lib/validators'

interface CommentModel {
  body: string
}

export interface CommentComposerSignature {
  Element: HTMLFormElement | HTMLFieldSetElement
  Args: {
    /** The `@name` of the Formwright form. */
    name: string
    /** The label of the field. */
    label: string
    /** The text of the send button. */
    submitLabel: string
    /** The body to start with, for an edit. */
    body?: string
    placeholder?: string
    /** Sends the body. `false` keeps the form as it is (the send did not happen). */
    onSubmit: (body: string) => unknown
    onCancel?: () => void
    /** Each change of the body. */
    onTyping?: () => void
  }
}

export default class CommentComposer extends Component<CommentComposerSignature> {
  @tracked model: CommentModel = { body: this.args.body ?? '' }

  submit = async (model: CommentModel): Promise<void> => {
    const sent = await this.args.onSubmit(model.body.trim())
    if (sent === false) return
    // A new model: the form starts again, empty.
    this.model = { body: '' }
  }

  changed = (): void => {
    this.args.onTyping?.()
  }

  cancel = (): void => {
    this.args.onCancel?.()
  }

  <template>
    <Form
      @model={{this.model}}
      @name={{@name}}
      @validator={{commentValidator}}
      @onSubmit={{this.submit}}
      @onChange={{this.changed}}
      class="kb-composer"
      ...attributes
      as |f|
    >
      <f.Field
        @for="body"
        @label={{@label}}
        @control="textarea"
        @placeholder={{@placeholder}}
      />
      <div class="kb-composer-actions">
        <f.Submit>{{@submitLabel}}</f.Submit>
        {{#if @onCancel}}
          <Button
            @variant="ghost"
            @size="sm"
            type="button"
            data-test-composer-cancel
            {{on "click" this.cancel}}
          >Cancel</Button>
        {{/if}}
      </div>
    </Form>
  </template>
}
