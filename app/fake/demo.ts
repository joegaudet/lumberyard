// The demo of the site (`/lumberyard/demo/`, demo/main.ts): the app on the in-page fake server,
// with no sign-in and no network. The tests use the same options and the same person switch.
import type { Demo } from 'kb/services/demo'
import type { FakeBackend, FakeBackendOptions } from './backend.ts'
import { ANA, USERS } from './fixtures.ts'

/** The options of the fake server of the demo, signed in as `login` (default Ana). */
export function demoOptions(login: string | null, prUrl: string): FakeBackendOptions {
  return {
    me: USERS.find(user => user.login === login) ?? ANA,
    // No sign-in form: the person switch of the notice changes the user.
    devLogin: false,
    install: null,
    prUrl,
    // A publish opens its pull request after a short time, as on the server.
    publishAfter: 800,
  }
}

/**
 * The demo on `backend`. A switch sets the user of the server, then calls `restart`: the Dovetail
 * client of the app starts once, so the page of the demo starts the app again.
 */
export function siteDemo(backend: FakeBackend, restart: () => void): Demo {
  return {
    people: backend.users.map(({ login, name }) => ({ login, name })),
    get me() {
      return backend.me?.login ?? ''
    },
    switchTo(login: string) {
      const user = backend.users.find(person => person.login === login)
      if (!user || user === backend.me) return
      backend.me = user
      restart()
    },
  }
}
