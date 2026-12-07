// The livery of the current team (PRD Re-skin and Team Livery, FR-16, FR-17, FR-18), with the
// flag `kb.team-livery` (it needs `kb.viewer-v2`). The `org` route loads it with the team, and the
// `page` route reads it again on each page that the user opens, so a member gets a new livery on
// the next page load. The application template puts `css` in a `<style>`; `applyTo` writes the
// livery into the document of a page in the frame, next to the highlight styles.
import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { appCss, frameCss, logoSrc } from 'kb/lib/livery'
import type { Livery, LiveryDocument } from 'kb/lib/livery'
import { orgApi } from 'kb/lib/org'
import type ApiService from './api.ts'
import type FlagsService from './flags.ts'

type FrameWindow = Window & typeof globalThis

export default class LiveryService extends Service {
  @service declare api: ApiService
  @service declare flags: FlagsService

  /** The effective livery of the team, or null (the flag is off, or no answer yet). */
  @tracked livery: Livery | null = null

  /** The style sheet of each page document in the frame. */
  #sheets = new WeakMap<Document, CSSStyleSheet>()
  /** The page documents that have the livery: a change of the livery goes to them too. */
  #docs = new Set<Document>()

  /** True when the app shows the team livery. */
  get on(): boolean {
    return this.flags.teamLivery
  }

  /** The CSS of the workspace tokens, or ''. */
  get css(): string {
    return this.on && this.livery ? appCss(this.livery) : ''
  }

  /** The livery of the team for the brand of the sidebar; null for the Lumberyard default. */
  get team(): Livery | null {
    return this.on && this.livery?.source !== 'default' ? this.livery : null
  }

  /** The `src` of the logo of the team, or null. */
  get logo(): string | null {
    const src = logoSrc(this.team?.logoUrl)
    return src ? this.api.logoUrl(src) : null
  }

  /** Reads the effective livery of the team. With no answer, the app keeps the livery it has. */
  async load(): Promise<void> {
    if (!this.on) return
    try {
      this.use((await this.api.json<LiveryDocument>(orgApi('/livery'))).data.attributes)
    } catch {
      // The workspace keeps its colours: the livery is not necessary to read the pages.
    }
  }

  /** Shows a livery in the app and in the pages of the frame: an answer of the server. */
  use(livery: Livery): void {
    this.livery = livery
    for (const doc of this.#docs) {
      if (doc.defaultView) this.applyTo(doc)
      else this.#docs.delete(doc)
    }
  }

  /** Writes the livery into the document of a page in the frame (FR-17). */
  applyTo(doc: Document | null): void {
    const win = doc?.defaultView as FrameWindow | null | undefined
    if (!doc || !win || !this.on) return
    this.#docs.add(doc)
    const css = this.livery ? frameCss(this.livery) : ''
    let sheet = this.#sheets.get(doc)
    if (!sheet) {
      if (!css) return
      // A sheet of the window of the frame: a sheet of another window cannot be adopted.
      sheet = new win.CSSStyleSheet()
      this.#sheets.set(doc, sheet)
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet]
    }
    sheet.replaceSync(css)
  }
}

declare module '@ember/service' {
  interface Registry {
    livery: LiveryService
  }
}
