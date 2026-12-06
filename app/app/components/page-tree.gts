// The tree of the index: each project, its groups, and the pages of each group nested by
// `parent`.
import Component from '@glimmer/component'
import type { TOC } from '@ember/component/template-only'
import { service } from '@ember/service'
import { LinkTo } from '@ember/routing'
import { Badge } from '@ember-joinery/ember'
import type KbService from 'kb/services/kb'
import type { TreePage } from 'kb/lib/kb-index'
import { DocumentKind } from 'kb/lib/enums'

const kindLabel = (kind: string) => DocumentKind.valueFor(kind)?.label ?? kind
const deeper = (depth: number | undefined) => (depth ?? 0) + 1
const pageCount = (n: number) => (n === 1 ? '1 page' : `${n} pages`)

const TreeNode: TOC<{ Args: { node: TreePage; depth?: number } }> = <template>
  <li class='kb-tree-page' data-test-tree-page={{@node.page.id}}>
    <LinkTo @route='page' @model={{@node.page.id}} class='kb-tree-link'>
      <span
        class='kb-tree-title'
        data-test-tree-page-title
        data-depth='{{if @depth @depth 0}}'
      >{{@node.page.title}}</span>
      <Badge @variant='outline' class='kb-kind'>{{kindLabel @node.page.kind}}</Badge>
      {{#if @node.page.status}}<span
          class='kb-muted kb-tree-status'
        >{{@node.page.status}}</span>{{/if}}
    </LinkTo>
    {{#if @node.children.length}}
      <ul class='kb-tree-children'>
        {{#each @node.children key='page.id' as |child|}}
          <TreeNode @node={{child}} @depth={{deeper @depth}} />
        {{/each}}
      </ul>
    {{/if}}
  </li>
</template>

export default class PageTree extends Component {
  @service declare kb: KbService

  <template>
    <div class='kb-tree' data-test-tree>
      {{#each this.kb.tree key='project.slug' as |entry|}}
        <section
          class='kb-tree-project'
          aria-labelledby='project-{{entry.project.slug}}'
          data-test-tree-project={{entry.project.slug}}
        >
          <h2
            id='project-{{entry.project.slug}}'
            class='kb-tree-project-name'
            data-test-tree-project-name
          >
            {{entry.project.name}}
            <span class='kb-muted'>{{pageCount entry.count}}</span>
          </h2>
          {{#if entry.project.problem}}
            <p class='kb-muted'>{{entry.project.problem}}</p>
          {{/if}}
          {{#each entry.groups key='id' as |group|}}
            <div class='kb-tree-group' data-test-tree-group={{group.id}}>
              <h3 class='kb-tree-group-title' data-test-tree-group-title>{{group.title}}</h3>
              <ul class='kb-tree-pages'>
                {{#each group.pages key='page.id' as |node|}}
                  <TreeNode @node={{node}} />
                {{/each}}
              </ul>
            </div>
          {{/each}}
        </section>
      {{/each}}
    </div>
  </template>
}
