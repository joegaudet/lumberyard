// The workspace state that stays in the browser between tests: the layout keys of localStorage.
import { checkA11y } from '@jig-ts/ember'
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

/**
 * The violations of the axe audit of the app, as `rule: target` lines. The rule
 * `landmark-no-duplicate-main` is off: the QUnit page has its own main landmark
 * (`<div id="qunit" role="main">`, out of the app), so axe always finds two. In its place, the
 * audit checks that the app has one `<main>`.
 */
export async function audit(): Promise<string[]> {
  const app = document.querySelector('#ember-testing') as HTMLElement
  // A part of a library changes its colours with a transition: audit the end colours.
  await Promise.all(document.getAnimations().map(animation => animation.finished))
  const found = await checkA11y(app)
  const mains = app.querySelectorAll('main, [role="main"]').length
  return [
    ...found
      .filter(v => v.id !== 'landmark-no-duplicate-main')
      .flatMap(v => v.targets.map(target => `${v.id}: ${target}`)),
    ...(mains === 1 ? [] : [`one-main: the app has ${mains} main landmarks`]),
  ]
}
