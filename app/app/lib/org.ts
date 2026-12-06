// The team (the tenant) of the app: the first segment of each URL (`/<org>/...`). The rooms and
// the API paths of the app start with it (CONTRACT.md, "Tenants" and "Dovetail rooms"). One load
// of the app shows one team: the `org` route sets it, and a change of team loads the app again.
import { tracked } from '@glimmer/tracking'

/** The team of `/`, when `/api/me` does not name the configured tenant (signed out). */
export const DEFAULT_ORG = 'ember-workbench'

class OrgState {
  @tracked slug = DEFAULT_ORG
}

const state = new OrgState()

/** The slug of the current team. It is tracked. */
export const currentOrg = (): string => state.slug

/** Sets the slug of the current team. */
export function setOrg(slug: string): void {
  if (state.slug !== slug) state.slug = slug
}

/** A path of the API of the current team: `orgApi('/index')` is `/api/orgs/<org>/index`. */
export const orgApi = (path: string): string => `/api/orgs/${encodeURIComponent(state.slug)}${path}`
