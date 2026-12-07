// The demo of the site (`/lumberyard/demo/`). The page of the demo (demo/main.ts) gives it as
// `window.lumberyardDemo`. The app has no demo: this service then has null.
import Service from '@ember/service'

export interface DemoPerson {
  login: string
  name: string
}

export interface Demo {
  /** The people of the person switch. */
  readonly people: DemoPerson[]
  /** The login of the person that the app shows now. */
  readonly me: string
  /** Shows the app as another person, on the same data. */
  switchTo(login: string): void
}

declare global {
  interface Window {
    lumberyardDemo?: Demo
  }
}

export default class DemoService extends Service {
  demo: Demo | null = window.lumberyardDemo ?? null
}

declare module '@ember/service' {
  interface Registry {
    demo: DemoService
  }
}
