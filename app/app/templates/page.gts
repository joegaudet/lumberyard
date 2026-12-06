import type { TOC } from '@ember/component/template-only'
import PageView from 'kb/components/page-view'
import type PageController from 'kb/controllers/page'
import type { PageModel } from 'kb/routes/page'

const PageTemplate: TOC<{ Args: { model: PageModel; controller: PageController } }> = <template>
  <PageView
    @id={{@model.id}}
    @page={{@model.page}}
    @section={{@controller.section}}
    @thread={{@controller.thread}}
    @onSection={{@controller.setSection}}
    @onThread={{@controller.setThread}}
  />
</template>

export default PageTemplate
