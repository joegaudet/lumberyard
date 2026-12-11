// A Formwright control for a colour: a colour picker and a text field for the `#rrggbb` value.
// The label of the field points at the text field; the picker has its own name.
import Component from '@glimmer/component'
import { on } from '@ember/modifier'
import type { ControlSignature } from '@ember-formwright/ember'
import { colour } from 'kb/lib/livery'

export default class ColourControl extends Component<ControlSignature<string>> {
  /** The value of the picker: it takes only a `#rrggbb` colour. */
  get picked(): string {
    return colour(this.args.value) ?? '#000000'
  }

  change = (event: Event): void => {
    this.args.onChange((event.target as HTMLInputElement).value)
  }

  <template>
    <span class='kb-colour'>
      <input
        type='color'
        class='kb-colour-pick'
        value={{this.picked}}
        aria-label='Pick a colour for {{@label}}'
        disabled={{@disabled}}
        {{on 'input' this.change}}
      />
      <input
        type='text'
        id={{@id}}
        name={{@name}}
        class='fw-control fw-input kb-colour-hex'
        value={{@value}}
        maxlength='7'
        spellcheck='false'
        autocomplete='off'
        disabled={{@disabled}}
        aria-invalid={{if @invalid 'true'}}
        aria-describedby={{@describedBy}}
        data-test-fw-control='colour'
        {{on 'input' this.change}}
      />
    </span>
  </template>
}
