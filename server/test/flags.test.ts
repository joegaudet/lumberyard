// The feature flags of the app, with the Benchdog evaluator.
import assert from 'node:assert/strict'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import type { FlagSet } from '@benchdog-ts/core'
import { DEFAULT_FLAGS, flagsFor, loadFlagSet, parseFlagSet } from '../src/flags.ts'
import { ANA, BO } from './world.ts'

const SET: FlagSet = {
  flags: {
    'kb.editing': { key: 'kb.editing', gates: { groups: ['editors'] } },
    'kb.comments': { key: 'kb.comments', gates: { groups: ['signed-in'] } },
    'kb.beta': { key: 'kb.beta', gates: { actors: [BO.id] } },
  },
}

describe('flags', () => {
  it('gives the defaults with no flag set', async () => {
    assert.deepEqual(flagsFor(await loadFlagSet(null), null, false), DEFAULT_FLAGS)
    assert.deepEqual(flagsFor({ flags: {} }, ANA, true), {
      'kb.comments': true,
      'kb.editing': false,
    })
  })

  it('evaluates the groups editors and signed-in, and the other flags of the set', () => {
    assert.deepEqual(flagsFor(SET, ANA, true), {
      'kb.comments': true,
      'kb.editing': true,
      'kb.beta': false,
    })
    assert.deepEqual(flagsFor(SET, BO, false), {
      'kb.comments': true,
      'kb.editing': false,
      'kb.beta': true,
    })
    assert.deepEqual(flagsFor(SET, null, false), {
      'kb.comments': false,
      'kb.editing': false,
      'kb.beta': false,
    })
  })

  it('reads KB_FLAGS as inline JSON or as a path, and refuses a value that is not a flag set', async () => {
    assert.deepEqual(await loadFlagSet(JSON.stringify(SET)), SET)
    const dir = await mkdtemp(join(tmpdir(), 'kb-flags-'))
    const file = join(dir, 'flags.json')
    await writeFile(file, JSON.stringify(SET))
    assert.deepEqual(await loadFlagSet(file), SET)
    assert.throws(() => parseFlagSet([]), /not a Benchdog flag set/)
    assert.throws(() => parseFlagSet({ flags: [] }), /no flags object/)
    await assert.rejects(loadFlagSet('{ bad json'), SyntaxError)
  })
})
