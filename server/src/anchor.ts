// The anchor of a comment thread (CONTRACT.md, "comment-thread"). The client and the server use
// these same rules, so an anchor that the client makes is found again by the server. This module
// has no dependencies: the app ports it as it is.
//
// - The text of a section is its `textContent`, with each run of whitespace (`\s` of JavaScript)
//   changed to one space, and trimmed. The text of the whole page is the same for `main`.
// - Offsets and lengths count UTF-16 code units (JavaScript string indices).
// - `exact` is at most 1000 characters. `prefix` and `suffix` are the (at most) 32 characters
//   before and after it, in the text of the section.
// - To find an anchor: look for `prefix + exact + suffix` first, then for `exact` alone. When
//   `exact` occurs more than once, take the occurrence whose prefix and suffix match the most
//   characters (the first one on a tie).

/** The anchor of a thread, as the contract gives it. */
export type Anchor = {
  /** The id of the `main section[id]` of the selection, or null for the whole page. */
  section: string | null
  exact: string
  prefix: string
  suffix: string
  /** The sha256 of the page in the index when the thread was made. */
  pageHash: string
}

/** The longest `exact`. */
export const MAX_EXACT = 1000
/** The length of `prefix` and of `suffix`. */
export const CONTEXT = 32

/** A place in a text: `text.slice(start, end)` is the `exact` of the anchor. */
export interface TextRange {
  start: number
  end: number
}

/** Changes each run of whitespace to one space, and trims the text. */
export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * Makes the text parts of an anchor for `text.slice(start, end)`. `text` must be a normalized
 * text (`normalizeText`). Throws when the range is empty, out of the text or longer than
 * `MAX_EXACT`.
 */
export function quoteOf(
  text: string,
  range: TextRange,
): Pick<Anchor, 'exact' | 'prefix' | 'suffix'> {
  const { start, end } = range
  if (!(start >= 0 && end <= text.length && start < end))
    throw new RangeError('no text in the range')
  if (end - start > MAX_EXACT) throw new RangeError(`the selection is longer than ${MAX_EXACT}`)
  return {
    exact: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - CONTEXT), start),
    suffix: text.slice(end, end + CONTEXT),
  }
}

/** The count of characters that `a` and `b` have the same at their ends. */
export function sameAtEnd(a: string, b: string): number {
  let n = 0
  while (n < a.length && n < b.length && a[a.length - 1 - n] === b[b.length - 1 - n]) n++
  return n
}

/** The count of characters that `a` and `b` have the same at their starts. */
export function sameAtStart(a: string, b: string): number {
  let n = 0
  while (n < a.length && n < b.length && a[n] === b[n]) n++
  return n
}

/**
 * Finds the anchor in a normalized text. Gives the range of `exact`, or null when `exact` is
 * not in the text (or is empty).
 */
export function findAnchor(
  text: string,
  anchor: Pick<Anchor, 'exact' | 'prefix' | 'suffix'>,
): TextRange | null {
  const { exact, prefix, suffix } = anchor
  if (exact === '') return null
  const whole = text.indexOf(prefix + exact + suffix)
  if (whole !== -1)
    return { start: whole + prefix.length, end: whole + prefix.length + exact.length }
  let best: number | null = null
  let bestScore = -1
  for (let at = text.indexOf(exact); at !== -1; at = text.indexOf(exact, at + 1)) {
    const before = text.slice(Math.max(0, at - prefix.length), at)
    const after = text.slice(at + exact.length, at + exact.length + suffix.length)
    const score = sameAtEnd(before, prefix) + sameAtStart(after, suffix)
    if (score > bestScore) {
      best = at
      bestScore = score
    }
  }
  return best === null ? null : { start: best, end: best + exact.length }
}

/** The normalized text of a page: of `main`, and of each `main section[id]`. */
export interface PageText {
  main: string
  sections: ReadonlyMap<string, string>
}

/**
 * The text where an anchor lives: its section, or `main` for a null section. An empty string
 * when the page has no such section any more.
 */
export function anchorText(page: PageText, section: string | null): string {
  return section === null ? page.main : (page.sections.get(section) ?? '')
}

/** True when `exact` is not in the section of the anchor any more: the thread is outdated. */
export function isLost(page: PageText, anchor: Anchor): boolean {
  return findAnchor(anchorText(page, anchor.section), anchor) === null
}
