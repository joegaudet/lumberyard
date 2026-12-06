// What a route shows when its feature is off for the user (a Benchdog flag), or needs a user.
import type { TOC } from '@ember/component/template-only'
import { Empty } from '@ember-joinery/ember'

export interface FeatureOffSignature {
  Element: HTMLElement
  Args: { title: string; text: string }
}

const FeatureOff: TOC<FeatureOffSignature> = <template>
  <Empty data-test-feature-off ...attributes as |e|>
    <e.Header>
      <e.Title data-test-feature-off-title>{{@title}}</e.Title>
      <e.Description>{{@text}}</e.Description>
    </e.Header>
  </Empty>
</template>

export default FeatureOff
