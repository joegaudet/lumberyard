// Search over the pages and the sections of the index (Scribe, the in-browser index provider).
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import { Search } from '@scribe-ts/ember'
import type KbService from 'kb/services/kb'
import { pagesIndex } from 'kb/services/kb'
import type { SearchDoc } from 'kb/lib/kb-index'

/** The query params of a hit: the section, or none for a page. */
const sectionQuery = (doc: SearchDoc) => ({ section: doc.section || null, thread: null })

export default class PageSearch extends Component {
  @service declare kb: KbService

  <template>
    <Search
      @provider={{this.kb.search}}
      @index={{pagesIndex}}
      @perPage={{8}}
      @debounce={{120}}
      class='kb-search'
      data-test-search
      as |s|
    >
      <s.Input
        @label='Search the pages'
        @placeholder='Search pages and sections'
        data-test-search-input
      />
      {{#if s.state.q}}
        <s.Results @label='Pages and sections' class='kb-search-results' as |hit|>
          <s.Hit class='kb-search-hit' data-test-search-hit={{hit.id}}>
            <LinkTo
              @route='page'
              @model={{hit.document.page}}
              @query={{sectionQuery hit.document}}
              class='kb-search-link'
            >
              <span class='kb-search-title' data-test-search-title><s.Highlight
                  @hit={{hit}}
                  @field='title'
                /></span>
              {{#if hit.document.section}}
                <span class='kb-muted' data-test-search-page>{{hit.document.pageTitle}}</span>
                <Badge @variant='secondary'>Section</Badge>
              {{else}}
                <Badge @variant='outline'>Page</Badge>
              {{/if}}
              <span class='kb-muted'>{{hit.document.project}}</span>
            </LinkTo>
          </s.Hit>
        </s.Results>
        <s.Empty>No page or section matches.</s.Empty>
      {{/if}}
    </Search>
  </template>
}
