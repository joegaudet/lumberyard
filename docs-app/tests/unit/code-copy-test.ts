import { module, test } from 'qunit'
import { click } from '@ember/test-helpers'
import { addCopyButtons } from 'docs-app/code-copy'

function prose(): HTMLElement {
  const element = document.createElement('article')
  element.innerHTML =
    '<p>Text</p><pre class="shiki"><code>pnpm install</code></pre>' +
    '<figure class="example"><pre><code>example code</code></pre></figure>' +
    // A <pre> with no <code> is not a code sample.
    '<pre class="plain">text</pre>'
  return element
}

module('Unit | addCopyButtons', function () {
  test('gives each prose code block one copy button, and leaves examples alone', function (assert) {
    const element = prose()
    addCopyButtons(element)
    addCopyButtons(element)
    assert.strictEqual(element.querySelectorAll('button.code-copy').length, 1)
    assert.dom('pre.shiki button.code-copy', element).hasText('Copy')
    assert.dom('pre.shiki button.code-copy', element).hasAttribute('type', 'button')
    assert.dom('.example button', element).doesNotExist()
    assert.dom('pre.plain', element).hasText('text')
  })

  test('a click copies the code, not the button text', async function (assert) {
    const element = prose()
    document.querySelector('#ember-testing')!.append(element)
    addCopyButtons(element)
    const copied: string[] = []
    // An own property hides the prototype's getter; the delete below shows it again.
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (text: string) => void copied.push(text) },
    })
    try {
      await click(element.querySelector('button.code-copy')!)
      assert.deepEqual(copied, ['pnpm install'])
      assert.dom('button.code-copy', element).hasText('Copied')
    } finally {
      delete (navigator as { clipboard?: unknown }).clipboard
      element.remove()
    }
  })
})
