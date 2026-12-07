// The record setting of a tenant (PRD Storage and Hosting Modes, FR-1, ADR-0008): the store that
// keeps the pages and the notes, and wins a conflict. `claude`: the Claude record (M-2, M-3) and
// the sync runner. `postgres`: Postgres is the record (M-1, M-4), and the server refuses the sync.
import type { Config } from './config.ts'
import type { Tenant } from './tenants.ts'

export const RECORDS = ['postgres', 'claude'] as const
export type RecordSetting = (typeof RECORDS)[number]

export const isRecord = (value: unknown): value is RecordSetting =>
  (RECORDS as readonly unknown[]).includes(value)

/** The record setting of a tenant. KB_RECORD of an own deploy wins over the column of the tenant. */
export function recordOf(
  tenant: Pick<Tenant, 'record'>,
  config: Pick<Config, 'record'>,
): RecordSetting {
  return config.record ?? tenant.record
}

/** True when the sync runner can move the record of the tenant. Each sync route asks it first. */
export const allowSync = (
  tenant: Pick<Tenant, 'record'>,
  config: Pick<Config, 'record'>,
): boolean => recordOf(tenant, config) === 'claude'
