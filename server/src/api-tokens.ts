// The read-only API tokens of the agents. `KB_API_TOKENS` is a comma list of
// `<name>:<sha256 hex of the token>`, so the server keeps no token. A token gives read access to
// GET /api/threads, GET /api/documents and GET /api/documents/<id>, as the user `agent:<name>`.
// It never gives a write, and never a Dovetail connection.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export interface ApiToken {
  name: string
  /** The sha256 of the token (32 bytes). */
  digest: Buffer
}

const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/
const HEX = /^[0-9a-f]{64}$/i
const NAME_RULE = 'A name has 1 to 64 letters, digits, _, . or -.'

const sha256 = (text: string) => createHash('sha256').update(text).digest()

/** The tokens of `KB_API_TOKENS`. The messages never show a value, in case it is a token. */
export function parseApiTokens(value: string | undefined): ApiToken[] {
  const tokens: ApiToken[] = []
  const entries = (value ?? '')
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean)
  for (const [i, entry] of entries.entries()) {
    const at = entry.indexOf(':')
    if (at === -1)
      throw new Error(`KB_API_TOKENS: entry ${i + 1} is not <name>:<sha256 hex of the token>.`)
    const name = entry.slice(0, at)
    const hex = entry.slice(at + 1)
    if (!NAME.test(name))
      throw new Error(`KB_API_TOKENS: entry ${i + 1} has a bad name. ${NAME_RULE}`)
    if (!HEX.test(hex))
      throw new Error(
        `KB_API_TOKENS: entry ${i + 1} needs the sha256 of the token: 64 hex characters.`,
      )
    if (tokens.some(t => t.name === name))
      throw new Error(`KB_API_TOKENS: the name ${name} is there twice.`)
    tokens.push({ name, digest: Buffer.from(hex, 'hex') })
  }
  return tokens
}

/** The name of the token, or null. Each digest is compared in constant time. */
export function checkApiToken(tokens: readonly ApiToken[], token: string): string | null {
  if (!token) return null
  const digest = sha256(token)
  let found: string | null = null
  for (const t of tokens) if (timingSafeEqual(t.digest, digest) && found === null) found = t.name
  return found
}

/** A new random token, and its entry for `KB_API_TOKENS`. */
export function makeApiToken(name: string): { token: string; entry: string } {
  if (!NAME.test(name)) throw new Error(`The name is not valid. ${NAME_RULE}`)
  const token = `kb_${randomBytes(32).toString('base64url')}`
  return { token, entry: `${name}:${sha256(token).toString('hex')}` }
}
