// The inspector of a page: the tabs Comments, Outline and Details. The arrow keys move between
// the tabs. Here the Comments tab holds a note in place of the comment margin of a page.
import Inspector from 'kb/components/inspector'
import { Pane, markWorkspace } from '../support.gts'
import { CODEGEN, fixtureIndex } from '../../fake/fixtures.ts'

const page = fixtureIndex().pages.find(p => p.id === CODEGEN)
const noop = () => {}

export const story = {
  name: 'Workspace/Inspector',
  parameters: { order: 12 },
  setup: markWorkspace,
}

export const template = <template>
  <Pane>
    {{#if page}}
      <aside class='kb-aside' aria-label='Side panel'>
        <Inspector @page={{page}} @section='goals' @onSection={{noop}} @commentCount={{2}}>
          <p class='kb-muted'>The comment margin of the page shows here.</p>
        </Inspector>
      </aside>
    {{/if}}
  </Pane>
</template>
