import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { jig } from '@jig-ts/vite'

// The knowledge base server (`_kb/server`). In development, Vite sends the API, the sign-in and
// the Dovetail routes to it, so the app and the server have one origin. `KB_SERVER` changes it.
const server = process.env.KB_SERVER ?? 'http://localhost:4300'

export default defineConfig({
  plugins: [
    // The stories page: `npm start` serves it at /jig/, `npm run build:jig` builds dist-jig.
    jig(),
    classicEmberSupport(),
    ember(),
    babel({ babelHelpers: 'runtime', extensions }),
  ],
  server: {
    proxy: {
      '/api': { target: server, changeOrigin: false },
      '/auth': { target: server, changeOrigin: false },
      '/dovetail': { target: server, changeOrigin: false, ws: true },
    },
  },
})
