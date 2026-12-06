// `GET /api/flags`: the feature flags of the app for the current user, with the Benchdog
// evaluator (@benchdog-ts/core). `KB_FLAGS` is a Benchdog flag set: a path to a JSON file, or the
// JSON itself. With no flag set, each flag has its default.
import { readFile } from 'node:fs/promises'
import { evaluate } from '@benchdog-ts/core'
import type { Actor, FlagSet, GroupRegistry, Json } from '@benchdog-ts/core'
import type { KbUser } from './types.ts'

/** The flags of the app and their defaults. */
export const DEFAULT_FLAGS = { 'kb.comments': true, 'kb.editing': false } as const satisfies Record<
  string,
  Json
>

/** The groups that a flag can name: `editors` and `signed-in`. */
export const GROUPS: GroupRegistry = {
  editors: actor => actor.attributes?.['editor'] === true,
  'signed-in': actor => actor.id !== '',
}

export function parseFlagSet(value: unknown): FlagSet {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('KB_FLAGS is not a Benchdog flag set')
  const flags = (value as Record<string, unknown>)['flags']
  if (typeof flags !== 'object' || flags === null || Array.isArray(flags))
    throw new Error('KB_FLAGS has no flags object')
  return value as FlagSet
}

/** The flag set of `KB_FLAGS`: inline JSON (it starts with `{`), a path, or none. */
export async function loadFlagSet(value: string | null): Promise<FlagSet> {
  if (!value) return { flags: {} }
  const text = value.trim().startsWith('{') ? value : await readFile(value, 'utf8')
  return parseFlagSet(JSON.parse(text))
}

/** The value of each flag for the user: the flags of the app, and each other flag of the set. */
export function flagsFor(set: FlagSet, user: KbUser | null, editor: boolean): Record<string, Json> {
  const actor: Actor | undefined = user
    ? { id: user.id, attributes: { login: user.login, editor } }
    : undefined
  const context = actor ? { actor } : {}
  const values: Record<string, Json> = {}
  for (const [key, fallback] of Object.entries(DEFAULT_FLAGS))
    values[key] = evaluate<Json>(set, key, context, fallback, { groups: GROUPS }).value
  for (const key of Object.keys(set.flags)) {
    if (key in values) continue
    values[key] = evaluate<Json>(set, key, context, null, { groups: GROUPS }).value
  }
  return values
}
