/** Words the sidebar spells with capitals at each place in a name: acronyms and proper names. */
const ACRONYMS: Record<string, string> = {
  api: 'API',
  github: 'GitHub',
  postgres: 'Postgres',
}

/** Names with a spelling of their own. */
const NAMES: Record<string, string> = {
  'github-app': 'GitHub App',
  'pages-and-anchors': 'Pages and anchors',
  config: 'Config and secrets',
  'smoke-and-load': 'Smoke and load tests',
  'plan-and-decisions': 'Plan and decisions',
  publish: 'Publish a note',
}

/**
 * A page or section's name in the sidebar, in sentence case as the headings of the pages
 * (BRAND.md section 6): `run-locally` → "Run locally", `api-tokens` → "API tokens". A section's
 * `index` page is its "Overview".
 */
export function title(name: string): string {
  const bare = name.replace(/\.(g[jt]s\.)?md$/, '')
  if (bare === 'index') return 'Overview'
  if (NAMES[bare]) return NAMES[bare]
  return bare
    .split('-')
    .filter(Boolean)
    .map(
      (word, index) =>
        ACRONYMS[word] ?? (index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word),
    )
    .join(' ')
}
