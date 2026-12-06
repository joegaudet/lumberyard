// A page of the index: its head (title, kind, status, owner), the page in a frame, and the
// comment margin when the `kb.comments` flag is on.
import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge, Empty } from '@ember-joinery/ember'
import { DocumentKind } from 'kb/lib/enums'
import type { IndexPage } from 'kb/lib/kb-index'
import type KbService from 'kb/services/kb'
import PageFrame from './page-frame.gts'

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

  /** The document of the page in the frame, once it has loaded. */
  @tracked doc: Document | null = null
  /** The section that the reader sees now. */
  @tracked at: string | null = null

  get projectName(): string {
    const page = this.args.page
    return page ? (this.kb.project(page.project)?.name ?? page.project) : ''
  }

  setDocument = (doc: Document | null): void => {
    this.doc = doc
  }

  setAt = (section: string): void => {
    this.at = section
  }

  <template>
    {{#if @page}}
      <article class="kb-reader" data-test-page-view={{@page.id}}>
        <header class="kb-reader-head">
          <p class="kb-crumbs kb-muted">
            <LinkTo @route="index">Pages</LinkTo>
            <span aria-hidden="true">/</span>
            {{this.projectName}}
            {{#if @page.group}}
              <span aria-hidden="true">/</span>
              {{@page.group}}
            {{/if}}
          </p>
          <h1 data-test-page-title>{{@page.title}}</h1>
          <p class="kb-reader-meta">
            <Badge @variant="outline" class="kb-kind">{{kindLabel @page.kind}}</Badge>
            {{#if @page.status}}
              <Badge @variant="secondary" data-test-page-status>{{@page.status}}</Badge>
            {{/if}}
            {{#if @page.owner}}<span>{{@page.owner}}</span>{{/if}}
            {{#if @page.date}}<span class="kb-muted">{{@page.date}}</span>{{/if}}
            {{#if @page.url}}
              <a href={{@page.url}} target="_blank" rel="noopener noreferrer" class="kb-muted">
                Published page
              </a>
            {{/if}}
          </p>
        </header>
        <div class="kb-reader-body">
          {{#each (keyed @page) key="id" as |page|}}
            <PageFrame
              @page={{page}}
              @section={{@section}}
              @onSection={{@onSection}}
              @onDocument={{this.setDocument}}
              @onAt={{this.setAt}}
            />
          {{/each}}
        </div>
      </article>
    {{else}}
      <div class="kb-page">
        <Empty data-test-page-missing as |e|>
          <e.Header>
            <e.Title>No page has this id</e.Title>
            <e.Description>
              The index has no page
              <code>{{@id}}</code>. It may have moved or gone.
            </e.Description>
          </e.Header>
          <e.Content>
            <LinkTo @route="index">See all pages</LinkTo>
          </e.Content>
        </Empty>
      </div>
    {{/if}}
  </template>
}
