// The form of the fields of a note (Formwright): the title, the project, the group, the page above
// it in the tree, and the status. The new-note page and the details of a note use it. The check is
// the validator that Millwork made from the contract (`validators.Document`).
import Component from '@glimmer/component'
import type Owner from '@ember/owner'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { on } from '@ember/modifier'
import { set } from '@ember/object'
import { Button } from '@ember-joinery/ember'
import { Form } from '@ember-formwright/ember'
import { DocumentStatus } from 'kb/lib/enums'
import type { NoteFields } from 'kb/lib/records'
import { noteValidator } from 'kb/lib/validators'
import type KbService from 'kb/services/kb'

/** The model of the form: the attributes of a `document` that a user writes. */
export interface NoteModel {
  title: string
  kind: string
  /** The selects store null for their blank option. */
  project: string | null
  group: string | null
  /** A page id, or `''` or null for none. */
  parent: string | null
  status: string | null
}

interface Option {
  id: string
  label: string
}

/** The statuses, in the order of the work. */
export const STATUSES: readonly DocumentStatus[] = [
  DocumentStatus.Draft,
  DocumentStatus.InReview,
  DocumentStatus.Current,
  DocumentStatus.Superseded,
]

/** The project of the notes of Workbench itself (CONTRACT.md, `project`). */
export const WORKBENCH = 'workbench'

export interface NoteFormSignature {
  Element: HTMLFormElement | HTMLFieldSetElement
  Args: {
    /** The `@name` of the Formwright form. */
    name: string
    /** The fields to start with. Default: a draft of Workbench. */
    fields?: NoteFields
    submitLabel: string
    /** True to show the status field. The new-note form makes a draft. */
    withStatus?: boolean
    onSubmit: (fields: NoteFields) => unknown
    onCancel?: () => void
  }
}

export default class NoteForm extends Component<NoteFormSignature> {
  @service declare kb: KbService

  @tracked model: NoteModel
  /** The project of the form now: the groups and the pages of the selects are of it. */
  @tracked project: string

  constructor(owner: Owner, args: NoteFormSignature['Args']) {
    super(owner, args)
    const fields = args.fields
    this.model = {
      title: fields?.title ?? '',
      kind: 'note',
      project: fields?.project ?? WORKBENCH,
      group: fields?.group ?? '',
      parent: fields?.parent ?? '',
      status: fields?.status ?? 'draft',
    }
    this.project = this.model.project ?? WORKBENCH
  }

  get projects(): Option[] {
    const options = this.kb.projects.map(project => ({ id: project.slug, label: project.name }))
    return options.some(option => option.id === WORKBENCH)
      ? options
      : [...options, { id: WORKBENCH, label: 'Workbench' }]
  }

  get groups(): Option[] {
    const groups = this.kb.project(this.project)?.groups ?? []
    return [
      { id: '', label: 'No group' },
      ...groups.map(group => ({ id: group.id, label: group.title })),
    ]
  }

  get parents(): Option[] {
    const pages = this.kb.pages.filter(page => page.project === this.project)
    return [
      { id: '', label: 'No page above it' },
      ...pages.map(page => ({ id: page.id, label: page.title })),
    ]
  }

  /** The statuses as options: the raw value is the key (the `id` of an enum member is itself). */
  get statuses(): Option[] {
    return STATUSES.map(status => ({ id: status.value, label: status.label }))
  }

  changed = (path: string, value: unknown, model: NoteModel): void => {
    if (path !== 'project') return
    this.project = typeof value === 'string' && value ? value : WORKBENCH
    // A group and a parent of another project do not hold (`set`, as the form writes the model).
    if (!this.groups.some(group => group.id === model.group)) set(model, 'group', '')
    if (!this.parents.some(page => page.id === model.parent)) set(model, 'parent', '')
  }

  submit = async (model: NoteModel): Promise<void> => {
    await this.args.onSubmit({
      title: model.title.trim(),
      project: model.project || WORKBENCH,
      group: model.group ?? '',
      parent: model.parent || null,
      status: model.status || 'draft',
    })
  }

  cancel = (): void => {
    this.args.onCancel?.()
  }

  <template>
    <Form
      @model={{this.model}}
      @name={{@name}}
      @validator={{noteValidator}}
      @onSubmit={{this.submit}}
      @onChange={{this.changed}}
      class='kb-note-form'
      ...attributes
      as |f|
    >
      <f.Field @for='title' @label='Title' />
      <div class='kb-note-form-row'>
        <f.Field
          @for='project'
          @label='Project'
          @control='select'
          @options={{this.projects}}
          @storeKey={{true}}
        />
        <f.Field
          @for='group'
          @label='Group'
          @control='select'
          @options={{this.groups}}
          @storeKey={{true}}
        />
      </div>
      <f.Field
        @for='parent'
        @label='Page above it'
        @hint='Where the note goes in the tree.'
        @control='select'
        @options={{this.parents}}
        @storeKey={{true}}
      />
      {{#if @withStatus}}
        <f.Field
          @for='status'
          @label='Status'
          @control='select'
          @options={{this.statuses}}
          @storeKey={{true}}
        />
      {{/if}}
      <div class='kb-form-actions'>
        <f.Submit>{{@submitLabel}}</f.Submit>
        {{#if @onCancel}}
          <Button
            @variant='ghost'
            type='button'
            data-test-note-form-cancel
            {{on 'click' this.cancel}}
          >Cancel</Button>
        {{/if}}
      </div>
    </Form>
  </template>
}
