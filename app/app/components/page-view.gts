// A page of the index: its head (title, kind, status, owner), then the page in a frame with its
// comments (`PageReader`).
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge, Empty } from '@ember-joinery/ember'
import { DocumentKind } from 'kb/lib/enums'
import type { IndexPage } from 'kb/lib/kb-index'
import type KbService from 'kb/services/kb'
import PageReader from './page-reader.gts'

const kindLabel = (kind: string) => DocumentKind.valueFor(kind)?.label ?? kind

/** One frame for each page: a new page makes a new frame, with a new state. */
const keyed = (page: IndexPage) => [page]

export interface PageViewSignature {
  Args: {
    id: string
    page: IndexPage | undefined
    section: string | null
    thread: string | null
    onSection: (section: string | null) => void
    onThread: (thread: string | null) => void
  }
}

export default class PageView extends Component<PageViewSignature> {
  @service declare kb: KbService

  get projectName(): string {
    const page = this.args.page
    return page ? (this.kb.project(page.project)?.name ?? page.project) : ''
  }

  <template>
    {{#if @page}}
      <article class='kb-reader' data-test-page-view={{@page.id}}>
        <header class='kb-reader-head'>
          <p class='kb-crumbs kb-muted'>
            <LinkTo @route='org.index'>Pages</LinkTo>
            <span aria-hidden='true'>/</span>
            {{this.projectName}}
            {{#if @page.group}}
              <span aria-hidden='true'>/</span>
              {{@page.group}}
            {{/if}}
          </p>
          <h1 data-test-page-title>{{@page.title}}</h1>
          <p class='kb-reader-meta'>
            <Badge @variant='outline' class='kb-kind'>{{kindLabel @page.kind}}</Badge>
            {{#if @page.status}}
              <Badge @variant='secondary' data-test-page-status>{{@page.status}}</Badge>
            {{/if}}
            {{#if @page.owner}}<span>{{@page.owner}}</span>{{/if}}
            {{#if @page.date}}<span class='kb-muted'>{{@page.date}}</span>{{/if}}
            {{#if @page.url}}
              <a href={{@page.url}} target='_blank' rel='noopener noreferrer' class='kb-muted'>
                Published page
              </a>
            {{/if}}
          </p>
        </header>
        {{#each (keyed @page) key='id' as |page|}}
          <PageReader
            @page={{page}}
            @section={{@section}}
            @thread={{@thread}}
            @onSection={{@onSection}}
            @onThread={{@onThread}}
          />
        {{/each}}
      </article>
    {{else}}
      <div class='kb-page'>
        <Empty data-test-page-missing as |e|>
          <e.Header>
            <e.Title>No page has this id</e.Title>
            <e.Description>
              The index has no page
              <code>{{@id}}</code>. It may have moved or gone.
            </e.Description>
          </e.Header>
          <e.Content>
            <LinkTo @route='org.index'>See all pages</LinkTo>
          </e.Content>
        </Empty>
      </div>
    {{/if}}
  </template>
}
