// `npm run dev`: the server for a local run. The dev sign-in is on, the index is the test fixture
// (or KB_INDEX), and the database is PGlite in memory (or in KB_DATA_DIR). Each value of the
// environment wins over these defaults.
import { fileURLToPath } from 'node:url'

if (process.env['NODE_ENV'] === 'production') {
  console.error('kb: npm run dev is not for production. Use npm start.')
  process.exit(1)
}

const fixture = (name: string) =>
  fileURLToPath(new URL(`../test/fixtures/${name}`, import.meta.url))

const DEFAULTS: Record<string, string> = {
  HOST: '127.0.0.1',
  KB_DEV_LOGIN: '1',
  KB_EDITORS: 'ana,bo',
  KB_INDEX_RELOAD_SECONDS: '10',
  // Each part of the app: the editors can write notes too.
  KB_FLAGS: JSON.stringify({
    flags: { 'kb.editing': { key: 'kb.editing', gates: { groups: ['editors'] } } },
  }),
  // The people of the fixture go with the fixture index only.
  ...(process.env['KB_INDEX'] === undefined
    ? { KB_INDEX: fixture('index.json'), KB_PEOPLE: fixture('people.json') }
    : {}),
}

for (const [name, value] of Object.entries(DEFAULTS)) {
  if (process.env[name] === undefined) process.env[name] = value
}

// A dev run does not use the GITHUB_TOKEN of the shell: gh and other tools set it, and a publish
// with it opens a real pull request. Set KB_DEV_GITHUB_TOKEN to publish from a dev run.
process.env['GITHUB_TOKEN'] = process.env['KB_DEV_GITHUB_TOKEN'] ?? ''

console.log(
  'kb: dev run. Sign in with POST /auth/dev { "login": "ana" } (KB_EDITORS: ' +
    process.env['KB_EDITORS'] +
    ')',
)
await import('./main.ts')
