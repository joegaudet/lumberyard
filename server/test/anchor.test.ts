import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  CONTEXT,
  MAX_EXACT,
  anchorText,
  findAnchor,
  isLost,
  normalizeText,
  quoteOf,
  sameAtEnd,
  sameAtStart,
} from '../src/anchor.ts'
import type { Anchor } from '../src/anchor.ts'
import { pageText } from '../src/page-text.ts'

const anchor = (
  exact: string,
  prefix = '',
  suffix = '',
  section: string | null = null,
): Anchor => ({
  section,
  exact,
  prefix,
  suffix,
  pageHash: 'h',
})

describe('normalizeText', () => {
  it('changes each run of whitespace to one space and trims', () => {
    assert.equal(normalizeText('  a\n\n  b\t c  '), 'a b c')
  })

  it('counts the no-break space and other Unicode spaces as whitespace, as \\s does', () => {
    assert.equal(normalizeText('a  b c'), 'a b c')
  })

  it('gives an empty string for whitespace only', () => {
    assert.equal(normalizeText(' \n\t '), '')
  })
})

describe('quoteOf', () => {
  const text = 'The quick brown fox jumps over the lazy dog, and the dog does not move at all.'

  it('takes the exact text and the 32 characters on each side', () => {
    const start = text.indexOf('lazy dog')
    const q = quoteOf(text, { start, end: start + 'lazy dog'.length })
    assert.equal(q.exact, 'lazy dog')
    assert.equal(q.prefix, text.slice(start - CONTEXT, start))
    assert.equal(q.prefix.length, CONTEXT)
    assert.equal(q.suffix, text.slice(start + 8, start + 8 + CONTEXT))
  })

  it('takes fewer characters at the start and at the end of the text', () => {
    const q = quoteOf('abc def', { start: 0, end: 3 })
    assert.deepEqual(q, { exact: 'abc', prefix: '', suffix: ' def' })
    const r = quoteOf('abc def', { start: 4, end: 7 })
    assert.deepEqual(r, { exact: 'def', prefix: 'abc ', suffix: '' })
  })

  it('refuses an empty range, a range out of the text and a selection that is too long', () => {
    assert.throws(() => quoteOf('abc', { start: 1, end: 1 }), RangeError)
    assert.throws(() => quoteOf('abc', { start: 2, end: 9 }), RangeError)
    const long = 'x'.repeat(MAX_EXACT + 1)
    assert.throws(() => quoteOf(long, { start: 0, end: long.length }), RangeError)
    assert.equal(quoteOf(long, { start: 1, end: long.length }).exact.length, MAX_EXACT)
  })
})

describe('sameAtEnd and sameAtStart', () => {
  it('count the same characters from the end and from the start', () => {
    assert.equal(sameAtEnd('hello world', 'big world'), 6)
    assert.equal(sameAtEnd('abc', 'xyz'), 0)
    assert.equal(sameAtStart('world peace', 'world war'), 6)
    assert.equal(sameAtStart('', 'abc'), 0)
  })
})

describe('findAnchor', () => {
  it('finds prefix + exact + suffix', () => {
    const text = 'one two three two four'
    assert.deepEqual(findAnchor(text, anchor('two', 'three ', ' four')), { start: 14, end: 17 })
  })

  it('finds exact alone when the context changed', () => {
    const text = 'Alpha beta gamma.'
    assert.deepEqual(findAnchor(text, anchor('beta', 'NEW CONTEXT ', ' OTHER')), {
      start: 6,
      end: 10,
    })
  })

  it('takes the occurrence whose prefix and suffix match the most characters', () => {
    const text = 'see the cat. A big cat sat. The small cat ran.'
    // The prefix matches "small " at the third cat, the suffix " ran" too.
    const found = findAnchor(text, anchor('cat', 'The tiny small ', ' ran away'))
    assert.deepEqual(found, { start: text.lastIndexOf('cat'), end: text.lastIndexOf('cat') + 3 })
    // Only the suffix tells the second cat.
    const second = findAnchor(text, anchor('cat', 'zzz', ' sat'))
    assert.deepEqual(second, { start: text.indexOf('cat sat'), end: text.indexOf('cat sat') + 3 })
  })

  it('takes the first occurrence on a tie', () => {
    const text = 'x a y a z'
    assert.deepEqual(findAnchor(text, anchor('a', 'q', 'q')), { start: 2, end: 3 })
  })

  it('finds an overlapping occurrence', () => {
    const text = 'aaa b'
    assert.deepEqual(findAnchor(text, anchor('aa', '', ' b')), { start: 1, end: 3 })
  })

  it('gives null when exact is not in the text, or is empty', () => {
    assert.equal(findAnchor('abc', anchor('zzz')), null)
    assert.equal(findAnchor('abc', anchor('')), null)
  })

  it('finds again an anchor that quoteOf made, for each occurrence', () => {
    const text = normalizeText('The plan. The plan is good. The plan is late. The plan.')
    for (let at = text.indexOf('The plan'); at !== -1; at = text.indexOf('The plan', at + 1)) {
      const range = { start: at, end: at + 'The plan'.length }
      assert.deepEqual(findAnchor(text, quoteOf(text, range)), range)
    }
  })
})

describe('anchorText and isLost', () => {
  const page = {
    main: 'All the text. Summary text here.',
    sections: new Map([['summary', 'Summary text here.']]),
  }

  it('gives the section text, main for null, and an empty text for a section that is gone', () => {
    assert.equal(anchorText(page, 'summary'), 'Summary text here.')
    assert.equal(anchorText(page, null), page.main)
    assert.equal(anchorText(page, 'gone'), '')
  })

  it('is lost only when exact is not in its section', () => {
    assert.equal(isLost(page, anchor('text here', 'x', 'y', 'summary')), false)
    assert.equal(isLost(page, anchor('All the text', '', '', 'summary')), true)
    assert.equal(isLost(page, anchor('All the text', '', '', null)), false)
    assert.equal(isLost(page, anchor('text', '', '', 'gone')), true)
  })
})

describe('pageText', () => {
  const html = `<!doctype html><title>T</title>
  <nav>Not in main</nav>
  <main class="sheet">
    <header><h1>Title &amp; more</h1></header>
    <section id="summary">
      <h2>Summary</h2>
      <p>The   first
         line.<!-- a comment --></p>
      <script type="text/x-mermaid">flowchart LR
        A --> B</script>
      <template><p>Not text</p></template>
    </section>
    <section id="summary"><h2>Second with the same id</h2></section>
    <section><h2>No id</h2></section>
    <section id="outer"><h2>Outer</h2><section id="inner"><h2>Inner</h2><p>deep</p></section></section>
  </main>`

  it('gives the normalized textContent of main and of each section with an id', () => {
    const text = pageText(html)
    assert.equal(
      text.sections.get('summary'),
      'Summary The first line. flowchart LR A --> B',
      'script text is in textContent, comments and templates are not',
    )
    // As in the browser: no space comes between two tags with no whitespace between them.
    assert.equal(text.sections.get('outer'), 'OuterInnerdeep')
    assert.equal(text.sections.get('inner'), 'Innerdeep')
    assert.ok(text.main.startsWith('Title & more Summary The first line.'))
    assert.ok(!text.main.includes('Not in main'))
    assert.equal(text.sections.size, 3)
  })

  it('uses body when the page has no main', () => {
    assert.equal(pageText('<p>Only  <b>body</b></p>').main, 'Only body')
  })
})
