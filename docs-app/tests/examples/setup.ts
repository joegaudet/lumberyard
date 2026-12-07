// The setup of the samples of the testing guide (testing/harnesses.md). The page shows the code
// between `#region` and `#endregion`. The samples use the app (`kb`), its in-page fake server
// (`app/fake`) and its harnesses (`app/tests/harnesses`).
// WarpDrive's reactivity on Ember's autotracking, as the app imports it in app/app.ts.
import '@warp-drive/ember/install'
// #region setup
import type Owner from '@ember/owner'
import { BenchdogService } from '@benchdog-ts/ember'
import { DovetailService } from '@dovetail-ts/ember'
import CommentsService from 'kb/services/comments'
import FlagsService from 'kb/services/flags'
import KbService from 'kb/services/kb'
import NotesService from 'kb/services/notes'
import SessionService from 'kb/services/session'
import StoreService from 'kb/services/store'
import { FakeBackend } from '../../../app/fake/backend.ts'
import type { FakeBackendOptions } from '../../../app/fake/backend.ts'
import { fakeApi } from '../../../app/fake/api.ts'

/**
 * Starts the services of the app on a new in-page fake server, signed in as Ana, as the
 * application route does. Each test gets its own server.
 */
export async function startKb(
  owner: Owner,
  options: FakeBackendOptions = {},
): Promise<FakeBackend> {
  const backend = new FakeBackend(options)
  const services = {
    api: fakeApi(backend),
    benchdog: BenchdogService,
    comments: CommentsService,
    dovetail: DovetailService,
    flags: FlagsService,
    kb: KbService,
    notes: NotesService,
    session: SessionService,
    store: StoreService,
  }
  for (const [name, service] of Object.entries(services)) owner.register(`service:${name}`, service)
  const lookup = <T>(name: string) => owner.lookup(`service:${name}`) as T
  await Promise.all([lookup<KbService>('kb').load(), lookup<SessionService>('session').load()])
  await lookup<FlagsService>('flags').load()
  return backend
}
// #endregion
