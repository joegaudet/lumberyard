# The knowledge base server

This server runs the live Workbench knowledge base. `../CONTRACT.md` is the contract between
this server and the app in `../app/`. Read it first.

The server does these tasks:

- It serves `index.json` and the HTML of each Skillsaw page.
- It signs in users with GitHub.
- It runs the Dovetail rooms: the comment threads, the notes and the notifications.
- It publishes a note to git as a Skillsaw `note` page, through a pull request.
- It serves the built app (`../app/dist`).

One Node process serves all of this from one origin.

## Requirements

- Node 22.18 or later. Node runs the TypeScript files directly (type stripping). There is no build
  step.
- npm.
- Postgres 14 or later for production. For local runs and tests, the server uses PGlite (Postgres
  in WebAssembly). You do not need to install Postgres for them.

## Run it on your computer

```sh
npm install
npm run dev
```

`npm run dev` starts the server on `http://127.0.0.1:8787`. It uses these defaults:

- The index is the test fixture (`test/fixtures/index.json`), with two pages.
- The database is PGlite in memory. Set `KB_DATA_DIR` to keep the data between runs.
- The dev sign-in is on (`KB_DEV_LOGIN=1`). The editors are `ana` and `bo`.
- The server restarts when you change a file.

Each variable that you set wins over these defaults. For example, to use the index of a real
build:

```sh
KB_INDEX=../../_tree/out/index.json KB_EDITORS=yourlogin npm run dev
```

To sign in without GitHub, send a dev sign-in:

```sh
curl -c jar -H 'origin: http://127.0.0.1:8787' -H 'content-type: application/json' \
  -d '{"login":"ana"}' http://127.0.0.1:8787/auth/dev
curl -b jar http://127.0.0.1:8787/api/me
```

To see the app, build it first (`npm run build` in `../app/`). Without a build, the app routes
say that the app is not built. The API routes work.

## Tests

```sh
npm run typecheck
npm test
```

The tests use PGlite in memory, a fake GitHub (`test/fake-github.ts`) and the fixtures in
`test/fixtures/`. They do not use the network. The end-to-end test (`test/e2e.test.ts`) starts
the server on a free port and connects two Dovetail clients over WebSocket.

## Environment variables

| Variable | Default | Use |
|---|---|---|
| `PORT` | `8787` | The HTTP port. |
| `HOST` | `0.0.0.0` (`127.0.0.1` in dev) | The address to listen on. |
| `KB_PUBLIC_URL` | none | The public origin of the app, for example `https://kb.example.com`. The GitHub callback and the origin check use it. Without it, the server uses the `Host` header. Set it in production. |
| `KB_SECRET` | random (not in production) | The key that signs the session cookie and the Dovetail tokens. At least 32 characters. If you change it, all users must sign in again. |
| `KB_INDEX` | the fixture in dev | The path or the URL of `index.json`. Required. |
| `KB_PAGES_ROOT` | the folder of `index.json` | The folder that each local page must be in. A local build has page URLs that go out of the folder of `index.json` (to the checkouts of the projects). Set this to the folder that holds them all, for example `~/dev`. |
| `KB_PEOPLE` | none | The path of `people.json`: the owner names of the pages, to GitHub logins. The notifications use it. |
| `KB_EDITORS` | none | GitHub logins, with commas between them. Only an editor can write. An empty list refuses all writes. |
| `KB_PUBLIC_COMMENTS` | off | `1`: each signed-in user can read the comments and the notes. Only the editors can write. |
| `KB_DEV_LOGIN` | off (`1` in dev) | `1`: adds `POST /auth/dev`. Never set it in production. The server does not start with it when `NODE_ENV=production`. |
| `DATABASE_URL` | none | The Postgres URL. Without it, the server uses PGlite. |
| `KB_DATA_DIR` | none | The folder of the PGlite data. Without it and without `DATABASE_URL`, the data is in memory only. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | none | The GitHub OAuth app for the sign-in. |
| `GITHUB_TOKEN` | none | The token that writes the branches and opens the pull requests of a publish. Without it, a publish answers 503. |
| `KB_WORKBENCH_REPO` | `joegaudet/joegaudet.github.io` | The repo of the notes of the project `workbench`. |
| `KB_WORKBENCH_DIR` | none | A folder before `docs/` in the Workbench repo, for example `ember-workbench`. |
| `KB_FLAGS` | none | A Benchdog flag set: a path to a JSON file, or the JSON. The groups `editors` and `signed-in` are available. |
| `KB_APP_DIST` | `../app/dist` | The folder of the built app. |
| `KB_INDEX_RELOAD_SECONDS` | `300` (`10` in dev) | The time between two loads of the index. `0` stops the timer. |
| `KB_PR_CHECK_SECONDS` | `300` | The time between two checks of the open pull requests. `0` stops the timer. |

Send `SIGHUP` to the process to load the index, `people.json` and the flags again at once.

When the index loads and the `sha256` of a page changes, the server checks the anchors of the
threads of that page. A thread whose text is not on the page any more gets the state `outdated`.
The server also does this check at the start.

## Deploy

Run one Node process and one Postgres database.

1. Make a Postgres database. Set `DATABASE_URL`. The server makes and updates its tables at the
   start.
2. Make a GitHub OAuth app. Set its callback URL to `<KB_PUBLIC_URL>/auth/github/callback`. Set
   `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`.
3. Make a fine-grained GitHub token for the publish. Give it these permissions on the repo of each
   project and on the Workbench repo: Contents (read and write) and Pull requests (read and
   write). Set `GITHUB_TOKEN`.
4. Set `KB_PUBLIC_URL`, `KB_SECRET` (for example `openssl rand -base64 48`), `KB_INDEX`,
   `KB_EDITORS` and `NODE_ENV=production`.
5. Build the app in `../app/`. Then start the server with `npm start`.

Obey these rules:

- **Keep WebSockets open.** The live rooms use a WebSocket at `/dovetail/ws`. Use a host that
  runs a long-lived Node process, for example a VM, a container service, Fly.io, Render or
  Railway. Vercel serverless functions do not keep a WebSocket open, so they cannot run this
  server.
- **Use one origin.** The app, the API and `/dovetail` must have the same origin. Dovetail sets no
  CORS headers, and the session cookie is `SameSite=Lax`.
- **Run one process.** The Dovetail rooms are in the memory of the process. Two processes do not
  share the live changes.
- **Pass the upgrade.** If a proxy is in front of the server, it must pass the `Upgrade` and
  `Connection` headers to `/dovetail/ws`, and keep idle connections open for at least 60 seconds.
- **Use HTTPS.** With an `https:` value in `KB_PUBLIC_URL`, the cookies get the `Secure` flag.

## Publish a note

`POST /api/documents/<id>/publish` starts a publish. The steps are in `../CONTRACT.md`. The server
writes `docs/notes/<date>-<slug>/index.html` on a new branch of the repo of the project, and opens
a pull request. While that pull request is open, the next publish writes to the same branch.
After the merge, the next publish opens a new pull request.

The server never writes over a change in git. A publish stops with the state `failed` in these
cases:

- The file on the base branch is not the file of the last merged publish.
- The file is on the base branch already at the first publish.
- The file on the branch of the open pull request changed after the last publish.

To continue, copy the change into the note or remove the change in git. Then publish again.

Until Skillsaw has the `note` kind on npm, `skillsaw tree` does not find `docs/notes/`. The pull
request says so.

## Files

| File | Use |
|---|---|
| `src/main.ts`, `src/dev.ts` | The start of the server (`npm start`, `npm run dev`). |
| `src/config.ts` | The environment variables. |
| `src/app.ts` | The routes, the Dovetail server and the timers. |
| `src/auth.ts` | The GitHub sign-in, the session, the tokens and the access rules. |
| `src/writes.ts` | `handleWrite`: the rules of each record, and the notifications. |
| `src/anchor.ts`, `src/page-text.ts`, `src/reanchor.ts` | The anchors of the threads. |
| `src/index-source.ts` | `index.json` and the pages, with the host allow-list and the cache. |
| `src/db.ts`, `src/migrations.ts`, `src/repos.ts`, `src/stores.ts` | The tables, and the Dovetail stores on them. |
| `src/publish.ts`, `src/note-page.ts`, `src/github.ts` | The publish of a note. |
| `src/flags.ts` | `GET /api/flags`, with the Benchdog evaluator. |
| `src/static.ts` | The built app. |
