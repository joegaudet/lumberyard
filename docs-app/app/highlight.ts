import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createOnigurumaEngine } from 'shiki/engine/oniguruma'
import { bundledThemes } from 'shiki/themes'

/**
 * The code theme of the Workbench sites (BRAND.md section 11). The theme names are only here (and
 * in scripts/site-highlight.mjs for the landing page). GitHub's high-contrast themes: each token
 * meets WCAG AA contrast on the code backgrounds of the guide, light and dark.
 */
export const THEMES = {
  light: 'github-light-high-contrast',
  dark: 'github-dark-high-contrast',
} as const

/** The other names of the languages of the pages. */
export const LANG_ALIAS = { sh: 'bash', jsonc: 'json' }

let instance: Promise<HighlighterCore> | undefined

/** One Shiki instance for the pages and the example frames. */
export function highlighter(): Promise<HighlighterCore> {
  return (instance ??= createHighlighterCore({
    themes: [bundledThemes[THEMES.light](), bundledThemes[THEMES.dark]()],
    langs: [
      import('shiki/langs/typescript.mjs'),
      import('shiki/langs/javascript.mjs'),
      import('shiki/langs/glimmer-ts.mjs'),
      import('shiki/langs/glimmer-js.mjs'),
      import('shiki/langs/handlebars.mjs'),
      import('shiki/langs/css.mjs'),
      import('shiki/langs/html.mjs'),
      import('shiki/langs/bash.mjs'),
      import('shiki/langs/json.mjs'),
    ],
    engine: createOnigurumaEngine(() => import('shiki/wasm')),
  }))
}

export async function highlight(code: string, lang = 'glimmer-ts'): Promise<string> {
  return (await highlighter()).codeToHtml(code.trimEnd(), {
    lang,
    themes: THEMES,
    defaultColor: 'light-dark()',
  })
}
