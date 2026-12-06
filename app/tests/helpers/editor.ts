// A gesture in the editor of a note that Harnessed has no action for: selecting text. The editor
// (ProseMirror) reads the selection of the page on `selectionchange` while it has the focus.
// The checks of the tests still go through the harnesses.
import { settled } from '@ember/test-helpers'

const CONTENT = '[data-test-dovetail-editor-content]'

function testRoot(): ParentNode {
  return document.querySelector('#ember-testing') ?? document
}

/** Selects the first `text` in the editor of the note, as a writer does with the mouse. */
export async function selectInEditor(text: string): Promise<void> {
  const content = testRoot().querySelector<HTMLElement>(CONTENT)
  if (!content) throw new Error('The page has no editor.')
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = (node as Text).data.indexOf(text)
    if (at === -1) continue
    // The editor puts its own selection back in the page 20 ms after a focus: wait for it.
    content.focus()
    await new Promise(resolve => setTimeout(resolve, 50))
    const range = document.createRange()
    range.setStart(node, at)
    range.setEnd(node, at + text.length)
    const selection = document.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    // `selectionchange` comes in a later task.
    await new Promise(resolve => setTimeout(resolve, 30))
    await settled()
    return
  }
  throw new Error(`The editor has no "${text}".`)
}
