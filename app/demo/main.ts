// The entry of the demo of the site (/lumberyard/demo/). It is outside app/, so the app does not
// load it. The app runs on the in-page fake server: no sign-in, and the data stays in the page.
//
//   ?as=ben    the person at the start: ana, ben or cal. Default ana.
//   ?peer=1    use the fake server of another frame or tab of the demo (fake/channel.ts), if one
//              answers. The landing page shows Ana and Ben side by side in this way.
import Application from 'kb/app'
import config from 'kb/config/environment'
import { fakeApi } from '../fake/api.ts'
import { FakeBackend } from '../fake/backend.ts'
import { ChannelBackend, findHost, serveChannel } from '../fake/channel.ts'
import { demoOptions, siteDemo } from '../fake/demo.ts'
import './demo.css'

const CHANNEL = 'lumberyard-demo'

async function start(): Promise<void> {
  const params = new URLSearchParams(location.search)
  const options = demoOptions(params.get('as'), `${import.meta.env.BASE_URL}pull-request.html`)
  // shortcut: with no server on the channel, `?peer=1` waits 5 s, then starts its own data. Show a
  // wait message if the second frame ever loads long before the first one.
  const host = params.has('peer') ? await findHost(CHANNEL) : null
  const backend = host ? new ChannelBackend(CHANNEL, host, options) : new FakeBackend(options)
  // The first frame holds the server, for each other frame and tab of the demo.
  if (!host) serveChannel(backend, CHANNEL)

  const person = { me: backend.me }
  // The Dovetail client of the app starts once: a new instance of the app, on the same server.
  const restart = () => {
    person.me = backend.me
    // A reload then starts as the same person, on new data.
    const url = new URL(location.href)
    url.searchParams.set('as', backend.me?.login ?? 'ana')
    history.replaceState(history.state, '', url)
    app.reset()
  }
  window.lumberyardDemo = siteDemo(backend, restart)

  class DemoApi extends fakeApi(backend) {
    // The app loads again after a sign-out or a change of team. The demo has no sign-in, so the
    // app starts again as the same person.
    reload(): void {
      backend.me ??= person.me
      restart()
    }
  }
  // The resolver comes before a registration of the application, so the instance gets it.
  Application.instanceInitializer({
    name: 'lumberyard-demo',
    initialize(instance) {
      instance.register('service:api', DemoApi)
    },
  })
  const app = Application.create(config.APP)
}

void start()
