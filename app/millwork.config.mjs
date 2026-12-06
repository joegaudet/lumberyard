// Millwork codegen: `npm run codegen` writes app/generated from ../contract/openapi.json.
// `npm run codegen -- --check` fails when a generated file differs from the contract.
import { defineConfig } from '@millwork-ts/codegen'

export default defineConfig({
  source: { path: '../contract/openapi.json' },
  out: 'app/generated',
  // Ember compiles legacy decorators: `declare` fields and `http` mock handlers.
  decorators: 'legacy',
})
