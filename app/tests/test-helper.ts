import Application from 'kb/app'
import config from 'kb/config/environment'
import * as QUnit from 'qunit'
import { setApplication } from '@ember/test-helpers'
import { configure } from '@harnessed-ts/core'
import { install } from '@harnessed-ts/qunit'
import '@harnessed-ts/should/register'
import { start as qunitStart, setupEmberOnerrorValidation } from 'ember-qunit'

// The harnessed matchers and the `should` checks (each passed check counts as an assertion),
// once for all test files. `testId('x')` finds `data-test-x`. A `.should` check retries until
// it passes or the time runs out: the frame, the live feeds and the in-page server are async,
// and Ember's `settled()` does not wait for them.
install(QUnit)
configure({ testIdAttribute: 'data-test-*', retryAssertions: true, defaultTimeout: 5000 })

// The panes of the workspace move with no transition in the tests (`--ly-duration`), so a test
// reads the end state. The 180 ms of a pane is checked in scripts/livery-colours.test.mjs.
const still = document.createElement('style')
still.textContent = ':root { --ly-duration: 0ms; }'
document.head.append(still)

export function start(): void {
  setApplication(Application.create(config.APP))
  setupEmberOnerrorValidation()
  qunitStart()
}
