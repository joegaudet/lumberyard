// `npm run token -- <name>`: prints a new read-only API token for an agent, and the entry of
// `KB_API_TOKENS` for it. The server keeps only the sha256 of the token.
import { makeApiToken } from './api-tokens.ts'

const name = process.argv[2]
if (!name) {
  console.error('Usage: npm run token -- <name>')
  process.exit(1)
}

try {
  const { token, entry } = makeApiToken(name)
  console.log(
    `A new read-only API token for "${name}". Give it to the agent. The server keeps only its sha256.\n`,
  )
  console.log(`${token}\n`)
  console.log('Add this entry to KB_API_TOKENS (put a comma between two entries):\n')
  console.log(`KB_API_TOKENS=${entry}`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
}
