// The anchor of a comment thread (CONTRACT.md, "comment-thread"). The server has the same rule
// in server/src/anchor.ts, so an anchor that the app makes is found again by the server.
//
// - The text of a section is its `textContent`, with each run of white space changed to one
//   space, and trimmed. The text of the whole page is the same for `main`.
// - `exact` is the selected text (at most 1000 characters). `prefix` and `suffix` are the 32
//   characters before and after it, in the text of the section.
// - To find an anchor: `prefix + exact + suffix` first, then `exact` alone. When `exact` is there
//   more than once, the occurrence whose prefix and suffix match the most characters wins.
//
// The string functions are pure. The DOM functions read a document and never change it.

/** The longest `exact`. */
export const MAX_EXACT = 1000
/** The length of `prefix` and of `suffix`. */
export const CONTEXT = 32

/** The anchor of a thread, as the wire has it. */
export interface AnchorData {
  section: string | null
  exact: string
  prefix: string
  suffix: string
  pageHash: string
}

/** A span of the normalised text: `start` is the first character, `end` is after the last. */
export interface Span {
  start: number
  end: number
}

/** Each run of white space as one space, and no white space at the ends. */
export function normalize(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/**
 * The quote of the span `[start, end)` of a normalised text: `exact`, and the `prefix` and the
 * `suffix` around it. White space at the ends of the span is not in `exact`. A span longer than
 * `MAX_EXACT` keeps its first `MAX_EXACT` characters. Null when the span has no text.
 */
export function quote(
  text: string,
  start: number,
  end: number,
): { exact: string; prefix: string; suffix: string; span: Span } | null {
  let from = Math.max(0, Math.min(start, text.length))
  let to = Math.max(from, Math.min(end, text.length))
  while (from < to && text[from] === ' ') from++
  while (to > from && text[to - 1] === ' ') to--
  if (to - from > MAX_EXACT) to = from + MAX_EXACT
  // A cut can end on a space: the exact text never ends with one.
  while (to > from && text[to - 1] === ' ') to--
  if (from === to) return null
  return {
    exact: text.slice(from, to),
    prefix: text.slice(Math.max(0, from - CONTEXT), from),
    suffix: text.slice(to, to + CONTEXT),
    span: { start: from, end: to },
  }
}

/** Each index where `needle` starts in `text`, overlaps included. */
function occurrences(text: string, needle: string): number[] {
  const found: number[] = []
  if (!needle) return found
  for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + 1)) found.push(at)
  return found
}

/** How many characters of `prefix` match the text just before `at`, counted back from `at`. */
function prefixScore(text: string, at: number, prefix: string): number {
  let n = 0
  while (n < prefix.length && at - 1 - n >= 0) {
    if (text[at - 1 - n] !== prefix[prefix.length - 1 - n]) break
    n++
  }
  return n
}

/** How many characters of `suffix` match the text just after `at`, counted on from `at`. */
function suffixScore(text: string, at: number, suffix: string): number {
  let n = 0
  while (n < suffix.length && at + n < text.length) {
    if (text[at + n] !== suffix[n]) break
    n++
  }
  return n
}

/**
 * Finds `exact` of an anchor in a normalised text, with the rule of the contract. Null when the
 * text does not have `exact`. Of equal occurrences, the first one wins.
 */
export function find(
  text: string,
  anchor: Pick<AnchorData, 'exact' | 'prefix' | 'suffix'>,
): Span | null {
  const { exact, prefix, suffix } = anchor
  if (!exact) return null
  const whole = text.indexOf(prefix + exact + suffix)
  if (whole !== -1) return { start: whole + prefix.length, end: whole + prefix.length + exact.length }
  const candidates = occurrences(text, exact)
  let best: number | undefined
  let bestScore = -1
  for (const at of candidates) {
    const score = prefixScore(text, at, prefix) + suffixScore(text, at + exact.length, suffix)
    if (score > bestScore) {
      best = at
      bestScore = score
    }
  }
  return best === undefined ? null : { start: best, end: best + exact.length }
}

// ---------- the DOM side ----------

/** One character of a normalised text, and where it is in the DOM. */
interface Position {
  node: Text
  offset: number
}

/** The normalised text of an element, with the DOM position of each character. */
export interface TextMap {
  element: Element
  text: string
  positions: Position[]
}

const WHITE_SPACE = /\s/

/** The normalised text of `element` (its `textContent`), and the DOM position of each character. */
export function textMap(element: Element): TextMap {
  const doc = element.ownerDocument
  // 4 is NodeFilter.SHOW_TEXT. The global NodeFilter can be of another window (a frame).
  const walker = doc.createTreeWalker(element, 4)
  let text = ''
  const positions: Position[] = []
  let space: Position | null = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const textNode = node as Text
    const data = textNode.data
    for (let offset = 0; offset < data.length; offset++) {
      if (WHITE_SPACE.test(data.charAt(offset))) {
        // A space shows only between two words: not at the start, and not at the end.
        if (text.length > 0 && !space) space = { node: textNode, offset }
        continue
      }
      if (space) {
        text += ' '
        positions.push(space)
        space = null
      }
      text += data.charAt(offset)
      positions.push({ node: textNode, offset })
    }
  }
  return { element, text, positions }
}

/** A DOM range of the span `[start, end)` of a text map. Null for an empty or bad span. */
export function rangeOf(map: TextMap, span: Span): Range | null {
  const first = map.positions[span.start]
  const last = map.positions[span.end - 1]
  if (span.end <= span.start || !first || !last) return null
  const range = map.element.ownerDocument.createRange()
  range.setStart(first.node, first.offset)
  range.setEnd(last.node, last.offset + 1)
  return range
}

/** The index in the normalised text of `element` of a DOM boundary point inside it. */
function indexOf(element: Element, container: Node, offset: number, length: number): number {
  const before = element.ownerDocument.createRange()
  before.setStart(element, 0)
  before.setEnd(container, offset)
  const raw = before.toString().replace(/\s+/g, ' ').replace(/^ /, '')
  return Math.min(raw.length, length)
}

/** The span of a DOM range in the text map of an element. The parts outside it are cut off. */
export function spanOf(map: TextMap, range: Range): Span {
  const { element, text } = map
  const inside = (node: Node) => element === node || element.contains(node)
  const start = inside(range.startContainer)
    ? indexOf(element, range.startContainer, range.startOffset, text.length)
    : 0
  const end = inside(range.endContainer)
    ? indexOf(element, range.endContainer, range.endOffset, text.length)
    : text.length
  return { start, end: Math.max(start, end) }
}

/** The `main` of a page document, or null. */
export function mainOf(doc: Document): Element | null {
  return doc.querySelector('main')
}

/** The `main section[id]` that holds `node`, or null. */
export function sectionOf(node: Node): Element | null {
  const element = node.nodeType === 1 ? (node as Element) : node.parentElement
  const section = element?.closest('section[id]') ?? null
  return section?.closest('main') ? section : null
}

/** The element of an anchor: its section, or `main` when the section is null. */
export function anchorElement(doc: Document, section: string | null): Element | null {
  const main = mainOf(doc)
  if (!main) return null
  if (section === null) return main
  for (const candidate of main.querySelectorAll('section[id]')) {
    if (candidate.id === section) return candidate
  }
  return null
}

/**
 * The anchor of a selection in a page: the range must start in a `main section[id]`. The part
 * of the range after the end of the section is cut off. Null when the range has no text.
 */
export function anchorFromRange(range: Range, pageHash: string): AnchorData | null {
  const section = sectionOf(range.startContainer)
  if (!section) return null
  const map = textMap(section)
  const span = spanOf(map, range)
  const quoted = quote(map.text, span.start, span.end)
  if (!quoted) return null
  return {
    section: section.id,
    exact: quoted.exact,
    prefix: quoted.prefix,
    suffix: quoted.suffix,
    pageHash,
  }
}

/** Where an anchor is in a page now: the DOM range, or null when the text is not there. */
export function locate(doc: Document, anchor: AnchorData): Range | null {
  const element = anchorElement(doc, anchor.section)
  if (!element) return null
  const map = textMap(element)
  const span = find(map.text, anchor)
  return span ? rangeOf(map, span) : null
}
