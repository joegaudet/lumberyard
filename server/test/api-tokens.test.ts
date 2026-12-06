// The read-only API tokens of the agents (`KB_API_TOKENS`) and `npm run token`.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { describe, it } from 'node:test'
import { checkApiToken, makeApiToken, parseApiTokens } from '../src/api-tokens.ts'
import { readConfig } from '../src/config.ts'

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const run = promisify(execFile)
const SCRIPT = fileURLToPath(new URL('../src/token.ts', import.meta.url))

describe('API tokens', () => {
  it('parse KB_API_TOKENS: name and sha256, with commas between them', () => {
    const tokens = parseApiTokens(` ci:${sha('a')} , review-bot.2:${sha('b').toUpperCase()},`)
    assert.deepEqual(
      tokens.map(t => t.name),
      ['ci', 'review-bot.2'],
    )
    assert.equal(tokens[1]?.digest.toString('hex'), sha('b'))
    assert.deepEqual(parseApiTokens(undefined), [])
    assert.deepEqual(parseApiTokens(''), [])
  })

  it('refuse a wrong entry, with no token value in the message', () => {
    for (const [value, message] of [
      ['ci', /name>:<sha256/],
      [`:${sha('a')}`, /name/],
      [`a b:${sha('a')}`, /name/],
      [`${'x'.repeat(65)}:${sha('a')}`, /name/],
      ['ci:abc', /64 hex/],
      [`ci:${sha('a')}x`, /64 hex/],
      [`ci:${sha('a')},ci:${sha('b')}`, /twice/],
    ] as const) {
      assert.throws(() => parseApiTokens(value), message, value)
    }
  })

  it('give the name of a token, and null for each other token', () => {
    const a = makeApiToken('ci')
    const b = makeApiToken('bot')
    const tokens = parseApiTokens(`${a.entry},${b.entry}`)
    assert.equal(checkApiToken(tokens, a.token), 'ci')
    assert.equal(checkApiToken(tokens, b.token), 'bot')
    assert.equal(checkApiToken(tokens, `${a.token}x`), null)
    assert.equal(checkApiToken(tokens, ''), null)
    assert.equal(checkApiToken([], a.token), null)
  })

  it('make a random token and its entry, and the server keeps only the sha256', () => {
    const made = makeApiToken('ci')
    assert.match(made.token, /^kb_[A-Za-z0-9_-]{43}$/)
    assert.equal(made.entry, `ci:${sha(made.token)}`)
    assert.notEqual(makeApiToken('ci').token, made.token)
    assert.throws(() => makeApiToken('a b'), /name/)
  })

  it('are in the config', () => {
    const made = makeApiToken('ci')
    const config = readConfig({
      KB_INDEX: 'i',
      KB_SECRET: 'x'.repeat(32),
      KB_API_TOKENS: made.entry,
    })
    assert.equal(checkApiToken(config.apiTokens, made.token), 'ci')
    assert.throws(
      () => readConfig({ KB_INDEX: 'i', KB_SECRET: 'x'.repeat(32), KB_API_TOKENS: 'ci:1' }),
      /KB_API_TOKENS/,
    )
  })

  it('come from npm run token', async () => {
    const { stdout } = await run(process.execPath, [SCRIPT, 'ci-bot'])
    const token = /^(kb_\S+)$/m.exec(stdout)?.[1] ?? ''
    assert.ok(token, stdout)
    assert.ok(stdout.includes(`KB_API_TOKENS=ci-bot:${sha(token)}`), stdout)
    await assert.rejects(run(process.execPath, [SCRIPT]), /Usage/)
    await assert.rejects(run(process.execPath, [SCRIPT, 'a b']), /name/)
  })
})
