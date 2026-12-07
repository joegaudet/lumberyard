import { module, test } from 'qunit'
import { title } from 'docs-app/titles'

module('Unit | title', function () {
  test('names read in title case', function (assert) {
    assert.strictEqual(title('getting-started'), 'Getting Started')
    assert.strictEqual(title('run-locally.md'), 'Run Locally')
    assert.strictEqual(title('feature-flags.md'), 'Feature Flags')
  })

  test('some names keep their own spelling', function (assert) {
    assert.strictEqual(title('api-tokens.md'), 'API Tokens')
    assert.strictEqual(title('github-app.md'), 'GitHub App')
    assert.strictEqual(title('pages-and-anchors.md'), 'Pages and Anchors')
    assert.strictEqual(title('plan-and-decisions.md'), 'Plan and Decisions')
  })

  test("a section's index page is its overview", function (assert) {
    assert.strictEqual(title('index.md'), 'Overview')
  })
})
