/** Words the sidebar spells in capitals. */
const ACRONYMS: Record<string, string> = {
  api: 'API',
}

/** Names with a spelling of their own. */
const NAMES: Record<string, string> = {
  'github-app': 'GitHub App',
  'pages-and-anchors': 'Pages and Anchors',
  config: 'Config and Secrets',
  'smoke-and-load': 'Smoke and Load Tests',
  'plan-and-decisions': 'Plan and Decisions',
  publish: 'Publish a Note',
}

/**
 * A page or section's name in the sidebar, in title case: `run-locally` → "Run Locally",
 * `api-tokens` → "API Tokens". A section's `index` page is its "Overview".
 */
export function title(name: string): string {
  const bare = name.replace(/\.(g[jt]s\.)?md$/, '')
  if (bare === 'index') return 'Overview'
  if (NAMES[bare]) return NAMES[bare]
  return bare
    .split('-')
    .filter(Boolean)
    .map(word => ACRONYMS[word] ?? word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
