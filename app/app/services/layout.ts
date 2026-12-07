// The layout of the workspace (the flag `kb.viewer-v2`): the open sidebar and inspector, the tab
// of the inspector and the theme. The state stays in localStorage for the next visit. `start`
// marks the root element for the livery styles and listens for the shortcuts Cmd+B (Ctrl+B) and
// Cmd+period (Ctrl+period). With the flag off, nothing calls `start`, so the app is as before.
import Service from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { waitForPromise } from '@ember/test-waiters'

export const LAYOUT_KEYS = {
  sidebar: 'kb.sidebar',
  inspector: 'kb.inspector',
  tab: 'kb.tab',
  theme: 'kb.theme',
} as const

export const INSPECTOR_TABS = ['comments', 'outline', 'details'] as const
export type InspectorTab = (typeof INSPECTOR_TABS)[number]
export type Theme = 'light' | 'dark'
/** A pane that shows as a drawer over the page, when the app is narrow. */
export type Drawer = 'sidebar' | 'inspector'

/** Less wide than this, the panes are drawers (NFR-3). */
export const NARROW = 768

const DARK = '(prefers-color-scheme: dark)'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // No storage (a private window, a full quota): the state stays for this visit only.
  }
}

/** A promise of the next animation frame: the render of a change is in the DOM then. */
const afterFrame = (): Promise<void> =>
  new Promise(resolve => requestAnimationFrame(() => resolve()))

/** True when the key goes to a text field or an editor, which has its own Ctrl+B. */
function editable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.matches('input, textarea, select')
}

export default class LayoutService extends Service {
  @tracked sidebarOpen = read(LAYOUT_KEYS.sidebar) !== 'closed'
  @tracked inspectorOpen = read(LAYOUT_KEYS.inspector) !== 'closed'
  @tracked inspectorTab: InspectorTab =
    INSPECTOR_TABS.find(t => t === read(LAYOUT_KEYS.tab)) ?? 'comments'
  /** The theme that the user chose, or null to follow the system. */
  @tracked choice: Theme | null =
    (['light', 'dark'] as const).find(t => t === read(LAYOUT_KEYS.theme)) ?? null
  @tracked systemDark = this.media(DARK).matches

  /** The element of the AppShell Aside region, where a page renders its inspector. */
  @tracked inspectorHost: HTMLElement | null = null
  /** True when the app is less than 768px wide: the panes are drawers, and not stored. */
  @tracked narrow = false
  /** The open drawer of a narrow app. */
  @tracked drawer: Drawer | null = null

  #root: HTMLElement | null = null
  /** The element that had the focus before the drawer opened. */
  #opener: HTMLElement | null = null

  /** The media query list of `query`. A test replaces it to give a system theme. */
  media(query: string): MediaQueryList {
    return window.matchMedia(query)
  }

  get theme(): Theme {
    return this.choice ?? (this.systemDark ? 'dark' : 'light')
  }

  /** True when the sidebar shows: open, or the open drawer of a narrow app. */
  get sidebarShown(): boolean {
    return this.narrow ? this.drawer === 'sidebar' : this.sidebarOpen
  }

  /** True when the inspector shows: open, or the open drawer of a narrow app. */
  get inspectorShown(): boolean {
    return this.narrow ? this.drawer === 'inspector' : this.inspectorOpen
  }

  setNarrow = (narrow: boolean): void => {
    if (narrow === this.narrow) return
    this.narrow = narrow
    if (!narrow) this.drawer = null
  }

  closeDrawer = (): void => {
    if (!this.drawer) return
    this.drawer = null
    const opener = this.#opener
    this.#opener = null
    // The page is inert while the drawer is open: the focus goes back after the render.
    void waitForPromise(afterFrame().then(() => opener?.focus()))
  }

  #toggleDrawer(drawer: Drawer): void {
    if (this.drawer === drawer) return this.closeDrawer()
    const active = this.#root?.ownerDocument.activeElement
    if (!this.drawer) this.#opener = active instanceof HTMLElement ? active : null
    this.drawer = drawer
    // The focus goes into the drawer, after it renders.
    const doc = this.#root?.ownerDocument
    void waitForPromise(
      afterFrame().then(() =>
        doc?.querySelector<HTMLElement>(`[data-drawer-focus='${drawer}']`)?.focus(),
      ),
    )
  }

  toggleSidebar = (): void => {
    if (this.narrow) return this.#toggleDrawer('sidebar')
    this.sidebarOpen = !this.sidebarOpen
    write(LAYOUT_KEYS.sidebar, this.sidebarOpen ? 'open' : 'closed')
  }

  toggleInspector = (): void => {
    if (this.narrow) return this.#toggleDrawer('inspector')
    this.inspectorOpen = !this.inspectorOpen
    write(LAYOUT_KEYS.inspector, this.inspectorOpen ? 'open' : 'closed')
  }

  selectTab = (tab: InspectorTab): void => {
    this.inspectorTab = tab
    write(LAYOUT_KEYS.tab, tab)
  }

  /** Opens the inspector on the Comments tab: a click on a passage of a thread (FR-6). */
  openComments = (): void => {
    if (!this.inspectorShown) this.toggleInspector()
    this.selectTab('comments')
  }

  toggleTheme = (): void => {
    this.choice = this.theme === 'dark' ? 'light' : 'dark'
    write(LAYOUT_KEYS.theme, this.choice)
    this.#paint()
  }

  onKey = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.drawer && !event.defaultPrevented) {
      this.closeDrawer()
      event.preventDefault()
      return
    }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
    if (event.defaultPrevented || editable(event.target)) return
    if (event.key === 'b') this.toggleSidebar()
    else if (event.key === '.') this.toggleInspector()
    else return
    event.preventDefault()
  }

  /** Marks `root` for the livery styles and starts the shortcuts. Gives the function that stops. */
  start(root: HTMLElement): () => void {
    this.#root = root
    this.#paint()
    const doc = root.ownerDocument
    const system = this.media(DARK)
    const onSystem = (event: MediaQueryListEvent) => {
      this.systemDark = event.matches
      this.#paint()
    }
    doc.addEventListener('keydown', this.onKey)
    system.addEventListener('change', onSystem)
    return () => {
      doc.removeEventListener('keydown', this.onKey)
      system.removeEventListener('change', onSystem)
      delete root.dataset['kbWorkspace']
      delete root.dataset['theme']
      root.classList.remove('dark')
      if (this.#root === root) this.#root = null
    }
  }

  #paint(): void {
    const root = this.#root
    if (!root) return
    root.dataset['kbWorkspace'] = ''
    root.dataset['theme'] = this.theme
    // The Joinery parts have their dark rules under `.dark`.
    root.classList.toggle('dark', this.theme === 'dark')
  }
}

declare module '@ember/service' {
  interface Registry {
    layout: LayoutService
  }
}
