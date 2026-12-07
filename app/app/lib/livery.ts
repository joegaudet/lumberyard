// The team livery in the app (PRD Re-skin and Team Livery, FR-13, FR-16, FR-17): the answer of
// `GET /api/orgs/<org>/livery`, the colour check, the contrast, and the CSS of the app and of a
// page in the frame.
//
// Security: the CSS comes only from the three colours, after the check `^#[0-9a-f]{6}$`. A value
// that fails is dropped. The name and the mark never go into CSS, HTML or a `style` attribute.

/** The attributes of a `livery` resource (CONTRACT.md, `GET /api/livery`). */
export interface Livery {
  name: string
  mark: string
  accent: string
  accentDark: string
  paper: string
  /** The URL of the logo on the server, or null. */
  logoUrl: string | null
  source: 'team' | 'repo' | 'default'
  /** The repo of a `repo` livery, as `owner/name`. */
  sourceRepo: string | null
}

/** The answer of `GET`, `PUT` and `DELETE /livery`. */
export interface LiveryDocument {
  data: { type: 'livery'; id: string; attributes: Livery }
}

/** The colours of a livery: the only values that go into CSS. */
export type LiveryColours = Pick<Livery, 'accent' | 'accentDark' | 'paper'>

/** The colours of the Lumberyard livery (server/src/livery.ts). */
export const DEFAULT_LIVERY = {
  name: 'Lumberyard',
  accent: '#8a5a2b',
  accentDark: '#d9a46c',
  paper: '#f4f3f0',
} as const

/** The least contrast of an accent (WCAG 2.2 AA, normal text). */
export const MIN_CONTRAST = 4.5
/** The dark surface of the app, under the dark accent. */
export const DARK_SURFACE = '#1f1f23'

const HEX = /^#[0-9a-f]{6}$/

/** The colour in lower case when it is `#rrggbb`, else null. */
export function colour(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const lower = value.toLowerCase()
  return HEX.test(lower) ? lower : null
}

/** The relative luminance of a `#rrggbb` colour (WCAG 2.2). */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** The contrast ratio of two `#rrggbb` colours, from 1 to 21 (a copy of the server rule). */
export function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** A CSS rule, or '' when it has no declaration. */
const rule = (selector: string, declarations: (string | null)[]): string => {
  const body = declarations.filter(Boolean).join(';')
  return body ? `${selector}{${body}}` : ''
}
const declare = (name: string, value: string | null) => (value ? `${name}:${value}` : null)

/**
 * The CSS of the workspace: the livery tokens (`--ly-*`) of the light and the dark theme. The
 * highlights come from the accent of the theme. The dark theme keeps its own paper.
 */
export function appCss(livery: LiveryColours): string {
  const accent = colour(livery.accent)
  const accentDark = colour(livery.accentDark)
  const paper = colour(livery.paper)
  const on = ':root[data-kb-workspace]'
  return [
    rule(`${on}[data-theme='light']`, [
      declare('--ly-accent', accent),
      declare('--ly-paper', paper),
    ]),
    rule(`${on}[data-theme='dark']`, [declare('--ly-accent', accentDark)]),
    accent || accentDark
      ? rule(on, [
          '--ly-highlight:color-mix(in oklab,var(--ly-accent) 30%,transparent)',
          '--ly-highlight-active:color-mix(in oklab,var(--ly-accent) 55%,transparent)',
        ])
      : '',
  ]
    .filter(Boolean)
    .join('\n')
}

/**
 * The CSS of a Skillsaw page in the frame: `--accent` and `--paper`, with the selectors of the
 * dark theme of the page. The page keeps its own dark paper. The highlights of the threads
 * (`highlights.ts`) read `--ly-highlight` of the app, so they take the accent of `appCss`.
 */
export function frameCss(livery: LiveryColours): string {
  const accent = colour(livery.accent)
  const accentDark = colour(livery.accentDark)
  const paper = colour(livery.paper)
  const dark = [declare('--accent', accentDark)]
  return [
    rule(':root', [declare('--accent', accent), declare('--paper', paper)]),
    accentDark
      ? `@media (prefers-color-scheme:dark){${rule(':root:not([data-theme="light"])', dark)}}`
      : '',
    rule(':root[data-theme="dark"]', dark),
  ]
    .filter(Boolean)
    .join('\n')
}

const LOGO = /^\/api(?:\/orgs\/[^/?#\\]+)?\/livery\/logo\/[0-9a-f]{64}$/

/** The URL of a logo when it is a logo path of the server, else null. */
export function logoSrc(url: unknown): string | null {
  return typeof url === 'string' && LOGO.test(url) ? url : null
}
