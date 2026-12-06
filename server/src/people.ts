// `people.json` (path in `KB_PEOPLE`): the owner names of the Skillsaw pages, to GitHub logins.
// `{ "Joe Gaudet": "joegaudet" }`. The notifications use it.
import { readFile } from 'node:fs/promises'

export type People = ReadonlyMap<string, string>

export function parsePeople(value: unknown): People {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new Error('people.json is not an object of names to logins')
  const people = new Map<string, string>()
  for (const [name, login] of Object.entries(value)) {
    if (typeof login !== 'string' || login === '')
      throw new Error(`people.json: no login for "${name}"`)
    people.set(name.trim(), login)
  }
  return people
}

/** The people of the file, or none when there is no path. */
export async function loadPeople(path: string | null): Promise<People> {
  if (!path) return new Map()
  return parsePeople(JSON.parse(await readFile(path, 'utf8')))
}
