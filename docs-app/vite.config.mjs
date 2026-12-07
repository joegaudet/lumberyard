import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { kolay } from 'kolay/vite'

// Kolay's markdown plugin calls RegExp.escape, which Node has only from version 24. Lumberyard
// supports Node 22, so the guide adds it here.
// shortcut: escapes only the regex syntax characters; remove it when Node 22 is no longer supported.
RegExp.escape ??= text => text.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&')

export default defineConfig({
  // The guide is served from ember-workbench.dev/lumberyard/guide/.
  base: process.env.LUMBERYARD_GUIDE ? '/lumberyard/guide/' : '/',
  plugins: [
    classicEmberSupport(),
    ember(),
    kolay({}),
    babel({ babelHelpers: 'runtime', extensions }),
  ],
  resolve: {
    alias: [
      // The samples of the testing guide run the app (`kb`). Its config comes from a <meta> tag
      // of the app, so the guide gives it the config of the tests.
      {
        find: /^kb\/config\/environment$/,
        replacement: fileURLToPath(new URL('tests/stubs/kb-config.ts', import.meta.url)),
      },
    ],
    // One copy of each package that the app and the guide share. Harnessed: the Dovetail
    // test-support package brings an older one. Benchdog, Dovetail and Joinery: pnpm gives the app and the
    // guide two copies of them, with other peers, and each copy has its own services.
    dedupe: [
      '@harnessed-ts/core',
      '@harnessed-ts/should',
      '@benchdog-ts/ember',
      '@dovetail-ts/ember',
      '@dovetail-ts/notifications',
      '@ember-joinery/ember',
    ],
  },
  optimizeDeps: {
    // Kolay injects its virtual modules at runtime.
    exclude: ['kolay'],
    // With Kolay left out of pre-bundling, so are its dependencies, and the dev server sends them
    // to the browser as they are. Two in its markdown pipeline are CommonJS, which a browser can't
    // import: `debug` (micromark's development build imports it) and `extend` (from unified).
    include: [
      'kolay > remark-parse > mdast-util-from-markdown > micromark > debug',
      'kolay > unified > extend',
    ],
  },
})
