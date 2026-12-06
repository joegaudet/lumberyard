// The anchor rule of the contract (CONTRACT.md, "comment-thread"): the pure string functions,
// and the DOM side on a detached page document.
import { module, test } from 'qunit'
import {
  CONTEXT,
  MAX_EXACT,
  anchorElement,
  anchorFromRange,
  find,
  locate,
  normalize,
  quote,
  textMap,
} from 'kb/lib/anchor'

/** A page document with `main` and its sections, from HTML. */
function page(html: string): Document {
  return new DOMParser().parseFromString(`<!doctype html><body><main>${html}</main></body>`, 'text/html')
}

/** A range over the `n`th occurrence (from 0) of `needle` in the text nodes of `element`. */
function rangeOver(element: Element, needle: string, n = 0): Range {
  const doc = element.ownerDocument
  const walker = doc.createTreeWalker(element, 4)
  let seen = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const data = (node as Text).data
    for (let at = data.indexOf(needle); at !== -1; at = data.indexOf(needle, at + 1)) {
      if (seen++ === n) {
        const range = doc.createRange()
        range.setStart(node, at)
        range.setEnd(node, at + needle.length)
        return range
      }
    }
  }
  throw new Error(`No occurrence ${n} of ${needle}.`)
}

module('Unit | anchor | strings', function () {
  test('normalize changes each run of white space to one space and trims', function (assert) {
    assert.strictEqual(normalize('  One\n\n  two\tthree  '), 'One two three')
    assert.strictEqual(normalize('\n \t'), '')
  })

  test('quote gives the exact text with 32 characters of context', function (assert) {
    const text = 'a'.repeat(40) + 'THE QUOTE' + 'b'.repeat(40)
    const quoted = quote(text, 40, 49)
    assert.strictEqual(quoted?.exact, 'THE QUOTE')
    assert.strictEqual(quoted?.prefix, 'a'.repeat(CONTEXT))
    assert.strictEqual(quoted?.suffix, 'b'.repeat(CONTEXT))
    assert.deepEqual(quoted?.span, { start: 40, end: 49 })
  })

  test('quote keeps the context short at the ends of the text', function (assert) {
    const quoted = quote('Short text here', 6, 10)
    assert.strictEqual(quoted?.exact, 'text')
    assert.strictEqual(quoted?.prefix, 'Short ')
    assert.strictEqual(quoted?.suffix, ' here')
  })

  test('quote drops the spaces at the ends of the selection', function (assert) {
    const quoted = quote('one two three', 3, 8)
    assert.strictEqual(quoted?.exact, 'two')
    assert.strictEqual(quoted?.prefix, 'one ')
    assert.strictEqual(quoted?.suffix, ' three')
  })

  test('quote cuts the exact text at 1000 characters', function (assert) {
    const text = 'word '.repeat(400)
    const quoted = quote(text, 0, text.length)
    assert.ok(quoted)
    assert.ok((quoted?.exact.length ?? 0) <= MAX_EXACT, 'at most 1000 characters')
    assert.false(quoted?.exact.endsWith(' '), 'no space at the end')
    assert.strictEqual(quoted?.suffix.length, CONTEXT)
  })

  test('quote gives null for a selection of white space only', function (assert) {
    assert.strictEqual(quote('one two', 3, 4), null)
    assert.strictEqual(quote('one two', 2, 2), null)
  })

  test('find takes prefix + exact + suffix first', function (assert) {
    const text = 'the cat sat. the cat ran. the cat sat.'
    // The second "the cat sat" ends the text; the context picks the occurrence after "ran. ".
    const span = find(text, { exact: 'the cat', prefix: 'ran. ', suffix: ' sat.' })
    assert.deepEqual(span, { start: 26, end: 33 })
  })

  test('find takes the occurrence whose context matches the most characters', function (assert) {
    const text = 'Alpha beta gamma. Delta beta epsilon. Zeta beta eta.'
    // The page changed: no occurrence has the whole context, but one has most of it.
    const span = find(text, { exact: 'beta', prefix: 'XXX Delta ', suffix: ' epsilon!!!' })
    assert.deepEqual(span, { start: 24, end: 28 })
  })

  test('find takes the first occurrence when the context matches none', function (assert) {
    const text = 'beta one beta two'
    assert.deepEqual(find(text, { exact: 'beta', prefix: 'zzz', suffix: 'qqq' }), { start: 0, end: 4 })
  })

  test('find gives null when the exact text is not there, or empty', function (assert) {
    assert.strictEqual(find('one two three', { exact: 'four', prefix: '', suffix: '' }), null)
    assert.strictEqual(find('one two three', { exact: '', prefix: 'one', suffix: '' }), null)
  })

  test('find works with repeated text that overlaps', function (assert) {
    const text = 'aaaa'
    assert.deepEqual(find(text, { exact: 'aa', prefix: 'aa', suffix: '' }), { start: 2, end: 4 })
  })
})

module('Unit | anchor | DOM', function () {
  test('the text map of a section is its normalised textContent', function (assert) {
    const doc = page(`
      <section id="s">
        <h2>Title</h2>
        <p>One   <em>two</em>
           three</p>
        <p>four</p>
      </section>`)
    const section = anchorElement(doc, 's')
    assert.ok(section)
    if (!section) return
    const map = textMap(section)
    assert.strictEqual(map.text, normalize(section.textContent ?? ''))
    assert.strictEqual(map.text, 'Title One two three four')
    // The contract rule is textContent: two blocks with no white space between them join.
    const joined = page('<section id="j"><h2>A</h2><p>b</p></section>')
    const j = anchorElement(joined, 'j')
    assert.strictEqual(j ? textMap(j).text : null, 'Ab')
    assert.strictEqual(map.positions.length, map.text.length)
  })

  test('an anchor from a selection is found again, on the same occurrence', function (assert) {
    const doc = page(`
      <section id="summary">
        <h2>Summary</h2>
        <p>The queue keeps each write. The queue sends each write.</p>
      </section>
      <section id="other">
        <h2>Other</h2>
        <p>The queue is here too.</p>
      </section>`)
    const section = anchorElement(doc, 'summary')
    if (!section) throw new Error('No section.')
    const anchor = anchorFromRange(rangeOver(section, 'The queue', 1), 'hash-1')
    assert.deepEqual(anchor, {
      section: 'summary',
      exact: 'The queue',
      prefix: 'Summary The queue keeps each write. '.slice(-CONTEXT),
      suffix: ' sends each write.',
      pageHash: 'hash-1',
    })
    if (!anchor) return
    const range = locate(doc, anchor)
    assert.strictEqual(range?.toString(), 'The queue')
    assert.strictEqual(range?.startContainer.textContent?.indexOf('The queue sends'), range?.startOffset)
  })

  test('an anchor is found again when the white space of the page changed', function (assert) {
    const before = page('<section id="s"> <h2>S</h2> <p>Keep each write in the queue until the server answers.</p> </section>')
    const section = anchorElement(before, 's')
    if (!section) throw new Error('No section.')
    const anchor = anchorFromRange(rangeOver(section, 'in the queue'), 'h')
    if (!anchor) throw new Error('No anchor.')
    const after = page(`<section id="s">
      <h2>S</h2>
      <p>Keep each   write
         in   the
         queue until the server answers.</p></section>`)
    const range = locate(after, anchor)
    assert.ok(range, 'found')
    assert.strictEqual(normalize(range?.toString() ?? ''), 'in the queue')
  })

  test('a selection across elements and line breaks gives one exact text', function (assert) {
    const doc = page(`<section id="s">
      <h2>S</h2>
      <p>First <strong>bold
      part</strong> and</p>
      <p>next paragraph</p>
    </section>`)
    const section = anchorElement(doc, 's')
    if (!section) throw new Error('No section.')
    const range = doc.createRange()
    range.setStart(rangeOver(section, 'bold').startContainer, 0)
    range.setEnd(rangeOver(section, 'next').startContainer, 4)
    const anchor = anchorFromRange(range, 'h')
    assert.strictEqual(anchor?.exact, 'bold part and next')
    assert.strictEqual(anchor?.prefix, 'S First ')
    assert.strictEqual(anchor?.suffix, ' paragraph')
  })

  test('the part of a selection after its section is cut off', function (assert) {
    const doc = page(`
      <section id="a"> <h2>A</h2> <p>End of the first section.</p> </section>
      <section id="b"> <h2>B</h2> <p>Start of the second.</p> </section>`)
    const first = anchorElement(doc, 'a')
    const second = anchorElement(doc, 'b')
    if (!first || !second) throw new Error('No sections.')
    const range = doc.createRange()
    const from = rangeOver(first, 'first section')
    const to = rangeOver(second, 'Start')
    range.setStart(from.startContainer, from.startOffset)
    range.setEnd(to.endContainer, to.endOffset)
    const anchor = anchorFromRange(range, 'h')
    assert.strictEqual(anchor?.section, 'a')
    assert.strictEqual(anchor?.exact, 'first section.')
  })

  test('a selection outside a section gives no anchor', function (assert) {
    const doc = page('<h1>Title</h1> <section id="s"> <h2>S</h2> <p>Text.</p> </section>')
    const main = doc.querySelector('main')
    if (!main) throw new Error('No main.')
    assert.strictEqual(anchorFromRange(rangeOver(main, 'Title'), 'h'), null)
  })

  test('a missing text, or a missing section, is not found', function (assert) {
    const doc = page('<section id="s"> <h2>S</h2> <p>The text is new now.</p> </section>')
    const gone = { section: 's', exact: 'old words', prefix: '', suffix: '', pageHash: 'h' }
    assert.strictEqual(locate(doc, gone), null)
    assert.strictEqual(locate(doc, { ...gone, section: 'nope', exact: 'text' }), null)
  })

  test('an anchor with no section is found in main', function (assert) {
    const doc = page('<h1>Title words</h1> <section id="s"> <h2>S</h2> <p>Body.</p> </section>')
    const range = locate(doc, { section: null, exact: 'Title words', prefix: '', suffix: ' S', pageHash: 'h' })
    assert.strictEqual(range?.toString(), 'Title words')
  })
})
