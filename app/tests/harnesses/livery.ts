// The settings of the team livery (`components/livery-settings.gts`, PRD FR-12 to FR-14, NFR-4):
// the form, the contrast check, the logo upload, "Use the repo livery" and the preview.
import { ComponentHarness, label, role, testId } from '@harnessed-ts/core'
import { host } from './host.ts'

const clean = (text: string) => text.replace(/\s+/g, ' ').trim()

/** The text field with the label `field` exactly, as `Accent` or `Accent, dark theme`. */
const field = (name: string) => label(new RegExp(`^${name}$`))

export class LiverySettingsHarness extends ComponentHarness {
  /** Where the livery comes from now, as `Now from: the repo acme/handbook`. */
  async source(): Promise<string> {
    return clean(await this.elementBy(testId('livery-source')).text())
  }

  /** The value of a field, by its label. */
  async value(name: string): Promise<string> {
    return this.elementBy(field(name)).inputValue()
  }

  async fill(name: string, value: string): Promise<void> {
    await this.elementBy(field(name)).fill(value)
  }

  /** The `aria-invalid` of a field: `true`, or null. */
  async invalid(name: string): Promise<string | null> {
    return this.elementBy(field(name)).attribute('aria-invalid')
  }

  /** The error messages that the fields show. */
  async errors(): Promise<string[]> {
    return (await this.elementBy(testId('fw-error')).texts()).map(clean).filter(Boolean)
  }

  async canSave(): Promise<boolean> {
    return this.elementBy(role('button', { name: 'Save' })).isEnabled()
  }

  async save(): Promise<void> {
    await this.elementBy(role('button', { name: 'Save' })).click()
  }

  /** The status after a save, as `Saved.`, or ''. */
  async status(): Promise<string> {
    return clean(await this.elementBy(testId('livery-status')).text())
  }

  async upload(file: File): Promise<void> {
    await this.elementBy(testId('livery-logo')).upload(file)
  }

  /** An error of a save that is not on a field, or ''. */
  async formError(): Promise<string> {
    const error = this.elementBy(testId('livery-form-error'))
    return (await error.count()) ? clean(await error.text()) : ''
  }

  /** The message of the server for a logo that it refused, or ''. */
  async logoError(): Promise<string> {
    return clean(await this.elementBy(testId('livery-logo-error')).text())
  }

  /** True when the "Remove logo" button shows: the team has a logo. */
  async canRemoveLogo(): Promise<boolean> {
    return (await this.elementBy(role('button', { name: 'Remove logo' })).count()) > 0
  }

  async removeLogo(): Promise<void> {
    await this.elementBy(role('button', { name: 'Remove logo' })).click()
  }

  async canUseRepo(): Promise<boolean> {
    return (await this.elementBy(testId('livery-use-repo')).count()) > 0
  }

  async useRepo(): Promise<void> {
    await this.elementBy(testId('livery-use-repo')).click()
  }

  /** The team name in the preview of the workspace. */
  async previewName(): Promise<string> {
    return clean(await this.elementBy(testId('livery-preview-name')).text())
  }
}
host(LiverySettingsHarness, testId('livery-settings'))
