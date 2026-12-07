// The demo of the site (/lumberyard/demo/): the app on the in-page fake server, with no sign-in
// and no network (demo/main.ts). `LUMBERYARD_DEMO=1 vite build` builds it from demo/index.html to
// dist-demo, as the Jig page builds from jig/index.html. demo/pull-request.html goes beside it:
// the link of a publish in the demo goes there, not to GitHub.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const isDemoBuild = () => Boolean(process.env.LUMBERYARD_DEMO)

export function lumberyardDemo({
  page = 'demo/index.html',
  outDir = 'dist-demo',
  base = '/lumberyard/demo/',
} = {}) {
  // Embroider keeps the files of each build in its own folder, so a demo build and an app build
  // do not share one.
  if (isDemoBuild()) process.env.EMBROIDER_WORKING_DIRECTORY ??= 'node_modules/.embroider-demo'
  let root = process.cwd()
  return {
    name: 'lumberyard:demo',
    apply: 'build',
    enforce: 'pre',
    config() {
      if (!isDemoBuild()) return undefined
      return { base, build: { outDir, emptyOutDir: true } }
    },
    configResolved(config) {
      root = config.root
    },
    load(id) {
      if (!isDemoBuild() || id !== join(root, 'index.html')) return null
      return readFileSync(join(root, page), 'utf8')
    },
    generateBundle() {
      if (!isDemoBuild()) return
      this.emitFile({
        type: 'asset',
        fileName: 'pull-request.html',
        source: readFileSync(join(root, 'demo/pull-request.html'), 'utf8'),
      })
    },
  }
}
