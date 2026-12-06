import { service } from '@ember/service'
import Component from '@glimmer/component'
import { Alert } from '@ember-joinery/ember'
import PageTree from 'kb/components/page-tree'
import PageSearch from 'kb/components/page-search'
import type KbService from 'kb/services/kb'

export default class IndexTemplate extends Component {
  @service declare kb: KbService

  <template>
    <div class="kb-page kb-home" data-test-home>
      <header class="kb-page-head">
        <h1>{{this.kb.name}}</h1>
        <p class="kb-muted">
          The PRDs, the ADRs and the other pages of each Workbench project.
          {{#if this.kb.index.changed}}Changed {{this.kb.index.changed}}.{{/if}}
        </p>
      </header>
      {{#if this.kb.error}}
        <Alert @variant="destructive" data-test-index-error as |a|>
          <a.Title>The index did not load</a.Title>
          <a.Description>{{this.kb.error}}</a.Description>
        </Alert>
      {{else}}
        <PageSearch />
        <PageTree />
      {{/if}}
    </div>
  </template>
}
