// The entry of the stories page (Jig). `npm start` serves it at /jig/; `npm run build:jig` builds
// it to dist-jig. The live stories run on the in-page fake server, so the page needs no server.
import compatModules from '@embroider/virtual/compat-modules'
import { startJig } from '@jig-ts/ember'
import '@jig-ts/ember/jig.css'
import App from 'kb/app'
import config from 'kb/config/environment'
import { allStories } from './stories.ts'

// The Jig theme tool sets `data-theme` on <html>. Joinery puts its dark tokens on `.dark`.
const root = document.documentElement
new MutationObserver(() => root.classList.toggle('dark', root.dataset['theme'] === 'dark')).observe(root, {
  attributes: true,
  attributeFilter: ['data-theme'],
})

void startJig({
  App,
  config,
  modules: compatModules,
  title: 'Workbench knowledge base',
  themes: ['light', 'dark'],
  stories: allStories,
  // The live stories use the fake server: a request to the real API is a mistake.
  block: [/^\/api\//, /^\/auth\//, /^\/dovetail\//],
})
