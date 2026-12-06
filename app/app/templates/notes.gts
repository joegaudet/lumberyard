import Component from '@glimmer/component'
import { service } from '@ember/service'
import FeatureOff from 'kb/components/feature-off'
import type FlagsService from 'kb/services/flags'
import type SessionService from 'kb/services/session'

/** `/notes` and its routes: the notes (the `kb.editing` flag). */
export default class NotesTemplate extends Component {
  @service declare flags: FlagsService
  @service declare session: SessionService

  <template>
    {{#if this.flags.editing}}
      {{#if this.session.signedIn}}
        {{outlet}}
      {{else}}
        <div class='kb-page' data-test-route='notes'>
          <FeatureOff
            @title='Sign in'
            @text='Sign in to read and write the notes.'
            data-test-feature='notes'
          />
        </div>
      {{/if}}
    {{else}}
      <div class='kb-page' data-test-route='notes'>
        <FeatureOff
          @title='Notes are off'
          @text='The notes of Lumberyard are off for you.'
          data-test-feature='notes'
        />
      </div>
    {{/if}}
  </template>
}
