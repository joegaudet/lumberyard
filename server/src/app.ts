// The server: the API, the sign-in, the Dovetail routes and the built app, on one origin
// (CONTRACT.md, "HTTP routes").
import { createHash } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { serve } from '@hono/node-server'
import { createDovetailServer, dovetailRoutes } from '@dovetail-ts/server'
import type { DovetailServer } from '@dovetail-ts/server'
import { fromBase64, toBase64 } from '@dovetail-ts/protocol'
import type { JsonObject } from '@dovetail-ts/protocol'
import type { FlagSet } from '@benchdog-ts/core'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { WebSocketServer } from 'ws'
import * as Y from 'yjs'
import { Access, Auth, Signer, isUuid } from './auth.ts'
import type { Config } from './config.ts'
import type { Db } from './db.ts'
import { noteDocument, notesDocument, threadsDocument } from './documents.ts'
import type { Feed } from './feed.ts'
import { flagsFor, loadFlagSet } from './flags.ts'
import { GitHub } from './github.ts'
import { IndexSource, PageError } from './index-source.ts'
import { JSON_API, apiError, isObject, userResource } from './jsonapi.ts'
import { loadPeople } from './people.ts'
import type { People } from './people.ts'
import { PublishError, Publisher } from './publish.ts'
import { Reanchor } from './reanchor.ts'
import { Repos } from './repos.ts'
import { serveApp } from './static.ts'
import { SqlDocPersistence, SqlNotificationStore } from './stores.ts'
import { THREAD_STATES } from './types.ts'
import type { KbUser, ThreadState } from './types.ts'
import { Writes } from './writes.ts'

export interface KbOptions {
  config: Config
  db: Db
  /** The fetch of GitHub (OAuth and REST) and of a remote index. Tests give a fake. */
  fetch?: typeof fetch
  /** The base URL of the GitHub REST API. */
  githubApi?: string
  log?: (message: string) => void
  onError?: (error: unknown) => void
}

export interface Listening {
  port: number
  url: string
}

export interface Kb {
  app: Hono
  dovetail: DovetailServer<KbUser>
  repos: Repos
  index: IndexSource
  publisher: Publisher
  auth: Auth
  /** Loads the index, people.json and the flags again, and checks the anchors of changed pages. */
  reload(): Promise<void>
  /** Serves the app on a port (0 for a free port), with the WebSocket of Dovetail. */
  listen(port?: number, host?: string): Promise<Listening>
  /** Stops the timers, each connection and the HTTP server. The database stays open. */
  close(): Promise<void>
}

const PREFIXES = ['/api/', '/auth/', '/dovetail/']
/** The route of the files of the local pages. */
const FILES = '/api/files/'

/** The JSON:API answer of an error. */
const fail = (c: Context, status: 400 | 401 | 403 | 404 | 409 | 500 | 502 | 503, title: string, detail?: string) =>
  c.json({ errors: [apiError(status, title, detail)] }, status, { 'content-type': JSON_API })

export async function createKb(options: KbOptions): Promise<Kb> {
  const { config, db } = options
  const log = options.log ?? (message => console.log(message))
  const onError = options.onError ?? (error => console.error(error))
  const repos = new Repos(db)
  const index = new IndexSource({ location: config.index, pagesRoot: config.pagesRoot, fetch: options.fetch })
  await index.load()
  let people: People = await loadPeople(config.people)
  let flagSet: FlagSet = await loadFlagSet(config.flags)

  const access = new Access({ editors: config.editors, publicComments: config.publicComments })
  const auth = new Auth({
    signer: new Signer(config.secret),
    repos,
    access,
    publicUrl: config.publicUrl,
    github: config.github,
    devLogin: config.devLogin,
    apiTokens: config.apiTokens,
    fetch: options.fetch,
  })

  // The write rules send to the rooms through the Dovetail server, which needs the rules first.
  let dovetail: DovetailServer<KbUser> | null = null
  const feed: Feed = {
    publish: (room, document) => void dovetail?.publish(room, document),
    notify: async (userId, payload) => {
      if (!dovetail) throw new Error('The Dovetail server is not ready.')
      return dovetail.notify(userId, payload)
    },
  }
  const reanchor = new Reanchor({ repos, index, feed, onError })
  const writes = new Writes({ repos, index, feed, reanchor, people: () => people, onError })
  const docs = new SqlDocPersistence(db, { merge: updates => toBase64(Y.mergeUpdates(updates.map(fromBase64))) })

  const server = createDovetailServer<KbUser>({
    authenticate: token => auth.authenticate(token),
    authorize: (user, room, action) => access.authorize(user, room, action),
    // The presence shows the name of the signed-in user, not a name that the client sends.
    authorizeAwareness: (user, _room, state): JsonObject | false => {
      if (!user) return false
      const given = state['user']
      if (!isObject(given)) return state
      return { ...state, user: { ...given, id: user.id, name: user.name, login: user.login, avatarUrl: user.avatarUrl } }
    },
    handleWrite: write => writes.handle(write),
    docs,
    notifications: new SqlNotificationStore(db),
    mergeUpdates: updates => Y.mergeUpdates(updates),
    // Only a note has a doc: `body` in `doc:<uuid>`. An update must be a Yjs update.
    validateUpdate: (update, context) => {
      if (!context.room.startsWith('doc:') || !isUuid(context.room.slice(4)) || context.doc !== 'body') return false
      try {
        Y.decodeUpdate(update)
        return true
      } catch {
        return false
      }
    },
    onError,
  })
  dovetail = server

  const publisher = new Publisher({
    repos,
    docs,
    index,
    feed,
    github: config.githubToken ? new GitHub({ token: config.githubToken, fetch: options.fetch, api: options.githubApi }) : null,
    workbenchRepo: config.workbenchRepo,
    workbenchDir: config.workbenchDir,
    onError,
  })

  async function reload(): Promise<void> {
    const changed = await index.load()
    people = await loadPeople(config.people)
    flagSet = await loadFlagSet(config.flags)
    if (changed.length > 0) log(`The index changed: ${changed.length} page(s).`)
    await reanchor.run()
  }

  // ---- routes ----

  const app = new Hono()
  app.onError((error, c) => {
    onError(error)
    return fail(c, 500, 'Internal error')
  })
  app.use('*', async (c, next) => {
    await next()
    c.header('x-content-type-options', 'nosniff')
    c.header('referrer-policy', 'same-origin')
  })
  app.use('/api/*', auth.sameOrigin())
  app.use('/auth/*', auth.sameOrigin())

  /**
   * The reader of a read route: a user who can read, or an agent with an API token. Else an
   * answer: 401 with no user, 403 when the user cannot read.
   */
  async function reader(c: Context): Promise<KbUser | Response> {
    const user = await auth.user(c)
    if (user) {
      if (!access.canRead(user)) return fail(c, 403, 'Forbidden', 'Only an editor can read the comments and the notes.')
      return user
    }
    return auth.agent(c) ?? fail(c, 401, 'Sign in first')
  }

  app.get('/api/index', c => {
    c.header('cache-control', 'no-cache')
    return c.json(index.index)
  })

  app.get('/api/pages/*', async c => {
    let id: string
    try {
      id = decodeURIComponent(new URL(c.req.url).pathname.slice('/api/pages/'.length))
    } catch {
      return fail(c, 404, 'Not found')
    }
    try {
      const { html, sha256, base } = await index.served(id, FILES)
      // The sha256 of the file, and a part of the sha256 of the base: a new base is a new page.
      const etag = `"${sha256}-${createHash('sha256').update(base).digest('hex').slice(0, 8)}"`
      const headers = { etag, 'cache-control': 'no-cache' }
      if (c.req.header('if-none-match') === etag) return c.body(null, 304, headers)
      return c.body(html, 200, { ...headers, 'content-type': 'text/html; charset=utf-8' })
    } catch (error) {
      if (error instanceof PageError) return fail(c, error.status, error.status === 404 ? 'Not found' : 'Bad gateway', error.message)
      throw error
    }
  })

  // The files of a local page, for the relative URLs of the page (its base is this route).
  app.get(`${FILES}*`, async c => {
    let path: string[]
    try {
      path = new URL(c.req.url).pathname.slice(FILES.length).split('/').map(decodeURIComponent)
    } catch {
      return fail(c, 404, 'Not found')
    }
    try {
      const { bytes, type } = await index.file(path)
      return c.body(bytes.slice(), 200, {
        'content-type': type,
        'cache-control': 'no-cache',
        // A page file opened alone runs in its own sandbox, with no access to the app.
        'content-security-policy': 'sandbox',
      })
    } catch (error) {
      if (error instanceof PageError) return fail(c, 404, 'Not found')
      throw error
    }
  })

  app.get('/api/me', async c => {
    const user = await auth.user(c)
    if (!user) return fail(c, 401, 'Sign in first')
    return c.json({ data: userResource(user), meta: { editor: access.isEditor(user) } }, 200, { 'content-type': JSON_API })
  })

  app.get('/api/token', async c => {
    const user = await auth.user(c)
    if (!user) return fail(c, 401, 'Sign in first')
    c.header('cache-control', 'no-store')
    return c.json(auth.token(user))
  })

  app.get('/api/threads', async c => {
    const user = await reader(c)
    if (user instanceof Response) return user
    const page = c.req.query('page') || undefined
    const state = c.req.query('state') || undefined
    if (state !== undefined && !(THREAD_STATES as readonly string[]).includes(state))
      return fail(c, 400, 'Bad request', `state must be one of ${THREAD_STATES.join(', ')}.`)
    const threads = await repos.threads({ page, state: state as ThreadState | undefined })
    const comments = await repos.commentsOf(threads.map(t => t.id))
    // A thread with no comment is not shown (CONTRACT.md, "comment-thread").
    const shown = threads.filter(t => comments.some(cm => cm.threadId === t.id))
    return c.json(await threadsDocument(repos, shown, comments), 200, { 'content-type': JSON_API })
  })

  app.get('/api/documents', async c => {
    const user = await reader(c)
    if (user instanceof Response) return user
    return c.json(await notesDocument(repos, await repos.documents()), 200, { 'content-type': JSON_API })
  })

  app.get('/api/documents/:id', async c => {
    const user = await reader(c)
    if (user instanceof Response) return user
    const id = c.req.param('id')
    let note = isUuid(id) ? await repos.document(id) : null
    if (!note) return fail(c, 404, 'Not found')
    if (note.publish.state === 'open') {
      await publisher.checkPulls([id])
      note = (await repos.document(id)) ?? note
    }
    return c.json(await noteDocument(repos, note), 200, { 'content-type': JSON_API })
  })

  app.post('/api/documents/:id/publish', async c => {
    const user = await auth.user(c)
    if (!user) return fail(c, 401, 'Sign in first')
    if (!access.isEditor(user)) return fail(c, 403, 'Forbidden', 'Only an editor can publish.')
    const id = c.req.param('id')
    if (!isUuid(id)) return fail(c, 404, 'Not found')
    try {
      const note = await publisher.start(id, user)
      return c.json(await noteDocument(repos, note), 202, { 'content-type': JSON_API })
    } catch (error) {
      if (error instanceof PublishError) return fail(c, error.status, 'Cannot publish', error.message)
      throw error
    }
  })

  app.get('/api/flags', async c => {
    const user = await auth.user(c)
    c.header('cache-control', 'no-store')
    return c.json(flagsFor(flagSet, user, access.isEditor(user)))
  })

  app.all('/api/*', c => fail(c, 404, 'Not found'))
  app.route('/auth', auth.routes())
  app.route('/dovetail', dovetailRoutes(server))

  app.all('*', async c => {
    const path = new URL(c.req.url).pathname
    if (PREFIXES.some(prefix => path.startsWith(prefix))) return fail(c, 404, 'Not found')
    return (await serveApp(config.appDist, c.req.raw)) ?? fail(c, 404, 'Not found')
  })

  // ---- the server and the timers ----

  const timers: NodeJS.Timeout[] = []
  const every = (seconds: number, run: () => Promise<unknown>) => {
    if (seconds <= 0) return
    const timer = setInterval(() => void run().catch(onError), seconds * 1000)
    timer.unref()
    timers.push(timer)
  }
  every(config.indexReloadSeconds, reload)
  every(config.prCheckSeconds, () => publisher.checkPulls())
  // The index can have changed while the server was stopped.
  await reanchor.run()

  let http: ReturnType<typeof serve> | null = null
  let wss: WebSocketServer | null = null

  return {
    app,
    dovetail: server,
    repos,
    index,
    publisher,
    auth,
    reload,
    listen(port = config.port, host = config.host) {
      wss = new WebSocketServer({ noServer: true, maxPayload: server.limits.maxMessageBytes })
      return new Promise<Listening>((done, failed) => {
        http = serve({ fetch: app.fetch, port, hostname: host, websocket: { server: wss as WebSocketServer } }, info => {
          const address = info as AddressInfo
          const shown = host === '0.0.0.0' || host === '::' ? 'localhost' : host.includes(':') ? `[${host}]` : host
          done({ port: address.port, url: `http://${shown}:${address.port}` })
        })
        http.once('error', failed)
      })
    },
    async close() {
      for (const timer of timers) clearInterval(timer)
      server.close()
      wss?.close()
      const open = http
      if (open) {
        await new Promise<void>(done => {
          open.close(() => done())
          if ('closeAllConnections' in open) open.closeAllConnections()
        })
      }
      await publisher.settled()
    },
  }
}
