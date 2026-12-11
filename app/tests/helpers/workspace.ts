// The workspace state that stays in the browser between tests: the layout keys of localStorage.
import { LAYOUT_KEYS } from 'kb/services/layout'

/** Removes the stored layout, so that each test starts with the defaults. */
export function clearLayout(): void {
  for (const key of Object.values(LAYOUT_KEYS)) localStorage.removeItem(key)
}

/** The computed value of a CSS property of the first element of `selector`. */
export function computed(selector: string, property: string): string {
  const element = document.querySelector(selector)
  if (!element) throw new Error(`No element matches ${selector}.`)
  return getComputedStyle(element).getPropertyValue(property).trim()
}
