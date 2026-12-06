# The knowledge base app

This is the Ember app of the live Workbench knowledge base. It shows the pages of the index
(`index.json`) in a frame, and it adds two things:

- comment threads on each page, live, with presence;
- notes: documents that people write together in the app, and publish to git.

`../CONTRACT.md` is the contract between this app and the server (`../server`). Read it first.

## Run it with the server

The app and the server have one origin. In development, Vite serves the app and sends
`/api`, `/auth` and `/dovetail` (with the web socket) to the server.

1. Start the server (see `../server`). It listens on `http://localhost:4300`. For a local run,
   start it with `KB_DEV_LOGIN=1`, so the app can sign you in without GitHub.
2. In this folder:

   ```sh
   npm install
   npm start
   ```

3. Open the URL that Vite prints. Use **Dev sign-in** in the top bar to sign in as a login
   that is in `KB_EDITORS`.

Another server address: `KB_SERVER=http://localhost:5000 npm start`.

For production, `npm run build` writes the app to `dist/`. The server serves `dist/`, with
`index.html` for each app route.

## Scripts

| Script | What it does |
|---|---|
| `npm start` | The app in development, on the server of `KB_SERVER` (default `http://localhost:4300`). |
| `npm run build` | The production app, in `dist/`. |
| `npm test` | Builds the tests (in `dist-test/`) and runs them in headless Chrome. |
| `npm run typecheck` | Glint and TypeScript (`ember-tsc`), for the `.ts` and `.gts` files. |
| `npm run codegen` | Writes `app/generated/` from `../contract/openapi.json` (Millwork). Run it after each change of the contract, and commit the files. |

The tests use Chrome or Chromium: `CHROME_BIN`, or else `/opt/pw-browsers/chromium` when it is
there, or else the Chrome that testem finds.

## How it is made

| Folder | What is in it |
|---|---|
| `app/routes`, `app/templates`, `app/controllers` | The routes: `/` (the tree and the search), `/p/<page id>`, `/comments`, `/notes`, `/notes/new`, `/notes/<id>`. |
| `app/components` | The parts of the screens. |
| `app/services` | `api` (the HTTP routes and the Dovetail transport), `kb` (the index and the search), `session` (the user, the live client, the inbox), `flags`, `comments`, `store`. |
| `app/lib` | Plain modules: the anchor rule (`anchor.ts`), the index and the tree (`kb-index.ts`), the store ops (`records.ts`), the enum labels (`enums.ts`). |
| `app/generated` | Written by Millwork codegen. Do not change these files by hand. |
| `fake/` | An in-page fake of the server: the HTTP routes, the pages and the real Dovetail server core. The tests and the stories use it. It is not in the production build. |
| `tests/` | Unit tests and application tests. `tests/harnesses` has a harness for each part. |

## Tools

| Tool | Where |
|---|---|
| Dovetail | The live client (`session` service): store feed, optimistic writes, offline queue, presence, the notification inbox. |
| Joinery | The shell and the parts: bar, buttons, badges, popovers, menus, alerts. |
| Scribe | The search on the home page and the command palette (⌘K), with the in-browser index. |
| Benchdog | The flags `kb.comments` and `kb.editing`, from `GET /api/flags`. |
| Formwright | The forms: dev sign-in. |
| Real Enums | The labels and the classes of the states (`app/lib/enums.ts`). |
| Millwork | `../contract/openapi.json` to the WarpDrive schemas, the enums, the validators and the mocks (`npm run codegen`). |
| WarpDrive | The store of the records. |
| Harnessed | The harnesses of the tests (`tests/harnesses`). |
