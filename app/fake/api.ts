// The `api` service on the fake server: the tests and the stories register it in place of the
// real one, so the app talks to `FakeBackend` with no Node server.
import type Owner from '@ember/owner'
import type { DovetailConfig } from '@dovetail-ts/ember'
import type { ClientTransport } from '@dovetail-ts/protocol'
import ApiService from 'kb/services/api'
import type { FakeBackend } from './backend.ts'

/** An `api` service class on `backend`. */
export function fakeApi(backend: FakeBackend): typeof ApiService {
  return class FakeApiService extends ApiService {
    fetch(path: string, init: RequestInit = {}): Promise<Response> {
      return backend.fetch(path, init)
    }

    frameUrl(pageId: string): string {
      return backend.frameUrl(pageId)
    }

    logoUrl(url: string): string {
      return backend.logoUrl(url)
    }

    transport(): ClientTransport {
      return backend.connect()
    }

    dovetailOptions(): Partial<DovetailConfig> {
      return backend.dovetailOptions()
    }

    reload(url = '/'): void {
      backend.reloads.push(url)
    }
  }
}

/** Registers the fake `api` service in `owner`, before the app uses it. */
export function useFakeBackend(owner: Owner, backend: FakeBackend): void {
  owner.register('service:api', fakeApi(backend))
}
