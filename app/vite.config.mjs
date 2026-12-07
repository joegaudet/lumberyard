import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { jig } from '@jig-ts/vite'
import { lumberyardDemo } from './vite-demo.mjs'

// The Lumberyard server (`server/`). In development, Vite sends the API, the sign-in and
// the Dovetail routes to it, so the app and the server have one origin. `KB_SERVER` changes it.
const server = process.env.KB_SERVER ?? 'http://127.0.0.1:8787'

export default defineConfig({
  plugins: [
    // The stories page: `npm start` serves it at /jig/, `npm run build:jig` builds dist-jig.
    jig(),
    // The demo of the site: `npm run build:demo` builds dist-demo.
    lumberyardDemo(),
    classicEmberSupport(),
    ember(),
    babel({ babelHelpers: 'runtime', extensions }),
  ],
  resolve: {
    // One copy of Harnessed in the tests: the Dovetail and Formwright test-support packages
    // bring an older one, whose harnesses would not find the Ember driver of this one.
    dedupe: ['@harnessed-ts/core', '@harnessed-ts/should'],
  },
  server: {
    proxy: {
      '/api': { target: server, changeOrigin: false },
      '/auth': { target: server, changeOrigin: false },
      '/dovetail': { target: server, changeOrigin: false, ws: true },
    },
  },
})
