// The app compiles its own decorators with the legacy transform (`@tracked`, `@service`), and
// TypeScript checks the whole app with `experimentalDecorators`. `@Harness` is a standard
// (2023-11) decorator, so the harnesses call it as a function: `host(MyHarness, testId('x'))`.
import { Harness } from '@harnessed-ts/core'
import type { Selector } from '@harnessed-ts/core'

const context = (name: string) =>
  ({
    kind: 'class',
    name,
    addInitializer() {},
    metadata: {},
  }) as unknown as ClassDecoratorContext

/** Sets the host element of a harness class, as `@Harness({ host })` does. */
export function host<T extends abstract new (...args: never[]) => unknown>(cls: T, selector: Selector): T {
  return Harness({ host: selector })(cls, context(cls.name))
}
