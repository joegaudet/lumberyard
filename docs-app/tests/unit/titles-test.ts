import { module, test } from 'qunit'
import { title } from 'docs-app/titles'

module('Unit | title', function () {
  test('names read in sentence case, as the headings of the pages (BRAND.md section 6)', function (assert) {
    assert.strictEqual(title('getting-started'), 'Getting started')
    assert.strictEqual(title('run-locally.md'), 'Run locally')
    assert.strictEqual(title('feature-flags.md'), 'Feature flags')
  })

  test('some names keep their own spelling', function (assert) {
    assert.strictEqual(title('api-tokens.md'), 'API tokens')
    assert.strictEqual(title('github-app.md'), 'GitHub App')
    assert.strictEqual(title('own-postgres.md'), 'Own Postgres')
    assert.strictEqual(title('pages-and-anchors.md'), 'Pages and anchors')
    assert.strictEqual(title('plan-and-decisions.md'), 'Plan and decisions')
  })

  test("a section's index page is its overview", function (assert) {
    assert.strictEqual(title('index.md'), 'Overview')
  })
})
