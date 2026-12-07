// The notice of the demo of the site, with the person switch. In the demo, a switch starts the
// app again as the other person; here the switch only moves.
import { mockServices } from '@jig-ts/ember'
import DemoNotice from 'kb/components/demo-notice'
import type { Demo } from 'kb/services/demo'
import { USERS } from '../../fake/fixtures.ts'

class StoryDemo implements Demo {
  me = 'ana'
  people = USERS.map(({ login, name }) => ({ login, name }))
  switchTo = (login: string) => {
    this.me = login
  }
}

export const story = {
  name: 'Demo/Notice',
  setup: mockServices(() => ({ demo: { demo: new StoryDemo() } })),
}

export const template = <template><DemoNotice /></template>
