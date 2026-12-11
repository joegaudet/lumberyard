# Introduction

Lumberyard is the live knowledge base of the [Ember Workbench](https://ember-workbench.dev/). It
shows the Skillsaw pages of each project, and it adds two things to them:

- Comment threads on each page. Select text on a page, then write a comment. The thread
  shows in the margin of the page. The other readers of the page see each change live, with
  presence.
- Notes. A note is a document that people write in the app. Many people can edit a note at
  the same time. A note goes to git as a Skillsaw `note` page, through a pull request.

Git stays the source of truth for each published page. Lumberyard keeps the comments, the drafts
of the notes and the notifications.

## The parts

| Folder      | What it is                                                                     |
| ----------- | ------------------------------------------------------------------------------ |
| `server/`   | The server: Hono, `@dovetail-ts/server`, Postgres (PGlite in dev and tests).   |
| `app/`      | The Ember app (Vite, Embroider, TypeScript, `.gts`).                           |
| `contract/` | `openapi.json`: the JSON:API resources. Millwork codegen reads it.             |
| `e2e/`      | `smoke.cjs`: two people in two browsers, on the real server and the built app. |
| `docs/`     | The PRD and the ADRs, as Skillsaw pages.                                       |

One Node process serves the app, the API and the Dovetail routes from one origin. `CONTRACT.md`
at the root of the repo is the contract between the server and the app.

## The Workbench tools that Lumberyard uses

| Tool                                                | What Lumberyard uses it for                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [Dovetail](https://ember-workbench.dev/dovetail/)   | The live rooms: the store feed, presence, the offline queue, the inbox and the note editor. |
| [Millwork](https://ember-workbench.dev/millwork/)   | Codegen from `contract/openapi.json`: the schemas, the enums and the validators.            |
| [Joinery](https://ember-workbench.dev/joinery/)     | The shell and the parts of the app: the bar, buttons, badges, popovers and menus.           |
| [Harnessed](https://ember-workbench.dev/harnessed/) | The harnesses of the tests (`app/tests/harnesses`).                                         |
| [Jig](https://ember-workbench.dev/jig/)             | The stories of the parts of the app, and a test for each story.                             |
| [Skillsaw](https://ember-workbench.dev/skillsaw/)   | The pages: each page of the index is a Skillsaw page.                                       |

The app also uses Formwright, Lattice, Scribe, Switchyard, Real Enums and Benchdog. The table in
`app/README.md` tells where.

## The live demo

The [demo](https://ember-workbench.dev/lumberyard/demo/) is the app on example data, with no
sign-in. The data stays in your browser, and a reload starts the demo again. The person switch at
the top shows the app as Ana, Ben or Cal.

## Next

- [Run it locally](run-locally.md).
- Read about [tenants](../concepts/tenants.md), the first concept.
- See the parts of the app in the [stories](https://ember-workbench.dev/lumberyard/stories/).
