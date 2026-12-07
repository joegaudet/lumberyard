// The notice of the demo of the site (`/lumberyard/demo/`): the data stays in the browser, and a
// person switch shows the app as Ana, Ben or Cal. The app has no notice.
import Component from '@glimmer/component'
import { service } from '@ember/service'
import { modifier } from 'ember-modifier'
import { Alert, ToggleGroup } from '@ember-joinery/ember'
import type DemoService from 'kb/services/demo'

export default class DemoNotice extends Component {
  @service declare demo: DemoService

  // The page of a page is as high as the window under the bars: it subtracts the notice too.
  measure = modifier((element: HTMLElement) => {
    const root = document.documentElement
    const observer = new ResizeObserver(() =>
      root.style.setProperty('--kb-demo-height', `${element.offsetHeight}px`),
    )
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--kb-demo-height')
    }
  })

  switchTo = (login: string) => {
    // A press on the current person gives '': the person stays.
    if (login) this.demo.demo?.switchTo(login)
  }

  <template>
    {{#if this.demo.demo}}
      <Alert role='status' class='kb-demo' data-test-demo-notice {{this.measure}} as |alert|>
        <div class='kb-demo-text'>
          <alert.Title data-test-demo-title>This is a demo.</alert.Title>
          <alert.Description data-test-demo-description>
            Your comments and notes stay in this browser. A reload starts the demo again.
          </alert.Description>
        </div>
        <alert.Action>
          <div class='kb-demo-people'>
            <span class='kb-muted' aria-hidden='true'>Person</span>
            <ToggleGroup
              @type='single'
              @variant='outline'
              @size='sm'
              @spacing={{0}}
              @defaultValue={{this.demo.demo.me}}
              @onValueChange={{this.switchTo}}
              aria-label='Person'
              as |g|
            >
              {{#each this.demo.demo.people as |person|}}
                <g.Item @value={{person.login}} data-test-demo-person={{person.login}}>
                  {{person.name}}
                </g.Item>
              {{/each}}
            </ToggleGroup>
          </div>
        </alert.Action>
      </Alert>
    {{/if}}
  </template>
}
