// The Storage dialog of an owner (PRD Storage and Hosting Modes, WI-2): the database and the
// records of the team (ADR-0008).
import { ComponentHarness, label, role, testId } from '@harnessed-ts/core'
import { host } from './host.ts'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

export class StorageDialogHarness extends ComponentHarness {
  /** The chosen database: `hosted`, `url`, `neon` or `supabase`. */
  async database(): Promise<string | null> {
    return this.elementBy(testId('storage-database')).attribute('data-value')
  }

  /** The chosen place of the records: `postgres` or `claude`. */
  async record(): Promise<string | null> {
    return this.elementBy(testId('storage-record')).attribute('data-value')
  }

  /** Chooses a database or a record place by the name of its radio button. */
  async choose(name: string): Promise<void> {
    await this.elementBy(role('radio', { name })).click()
  }

  /** True when the radio button with this name is off. */
  async isDisabled(name: string): Promise<boolean> {
    return (await this.elementBy(role('radio', { name })).attribute('disabled')) !== null
  }

  async fillUrl(url: string): Promise<void> {
    await this.elementBy(label('Database URL')).fill(url)
  }

  async hasUrlField(): Promise<boolean> {
    return (await this.elementBy(label('Database URL')).count()) > 0
  }

  async canSave(): Promise<boolean> {
    return (await this.elementBy(role('button', { name: 'Save' })).attribute('disabled')) === null
  }

  async save(): Promise<void> {
    await this.elementBy(role('button', { name: 'Save' })).click()
  }

  /** The state of the team database, as the dialog says it, or ''. */
  async state(): Promise<string> {
    const state = this.elementBy(testId('storage-state'))
    return (await state.count()) ? clean(await state.text()) : ''
  }

  /** The error of a save, or ''. */
  async error(): Promise<string> {
    const error = this.elementBy(testId('storage-error'))
    return (await error.count()) ? clean(await error.text()) : ''
  }
}
host(StorageDialogHarness, testId('storage-dialog'))
