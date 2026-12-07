# Vercel

Lumberyard runs on Vercel Functions, and a Postgres bus joins the instances (ADR-0007). You can
also run it as one Node process. Both ways need one Postgres database.

## Build

`pnpm build:vercel` (at the root of the repo) builds the app, then writes `.vercel/output` with
the Build Output API of Vercel:

- `static/`: the files of the app. The CDN of Vercel serves them.
- `functions/index.func/`: one Node function, `server/src/vercel.ts` in one file. It serves the
  API, `/dovetail` and the routes of the app.
- `config.json`: the routes, and the jobs of Vercel Cron.

## Steps on Vercel

1. Make a project with the build command `pnpm build:vercel`. Turn on Fluid compute: the
   WebSockets need it.
2. Add Neon Postgres from the Vercel Marketplace. It sets `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED`. The bus listens on `DATABASE_URL_UNPOOLED`.
3. Set the variables of [Config and secrets](config.md), and `CRON_SECRET`.
4. Set `KB_INDEX_RELOAD_SECONDS`, `KB_PR_CHECK_SECONDS` and `KB_PURGE_SECONDS` to `0`. The cron
   jobs do that work.
5. Add the domain.

`vercel.ts` turns on the bus, and gives the work after an answer to `waitUntil`. A function has
no disk, so it needs `DATABASE_URL`.

## The bus

With `KB_BUS=1`, the instances share a bus: Postgres LISTEN/NOTIFY on the channel `lumberyard`.
The Dovetail server sends the changes of its rooms on the same bus. Thus two people in one room
on two instances see the live changes of each other.

- The LISTEN needs a direct connection: `KB_DATABASE_LISTEN_URL`, else `DATABASE_URL_UNPOOLED`,
  else `DATABASE_URL`. A pooled URL in transaction mode cannot LISTEN.
- The bus carries only live changes. The data is always in the tables.

## The cron jobs

| Job     | Schedule          | Work                                                                |
| ------- | ----------------- | ------------------------------------------------------------------- |
| `pulls` | each 5 minutes    | Checks the open pull requests of the notes.                         |
| `index` | each 5 minutes    | Loads the configured index again, and reads each repo that waits.   |
| `purge` | each day at 03:17 | Deletes the tenants that are uninstalled for 30 days, and old data. |

Vercel calls `GET /api/cron/<job>` with `Authorization: Bearer <CRON_SECRET>`.

## Rules

- **Keep WebSockets open.** The live rooms use a WebSocket at `/dovetail/ws`. On Vercel, a
  WebSocket closes at the longest run of the function. The Dovetail client then connects again
  and gets the changes that it did not see.
- **Use one origin.** The app, the API and `/dovetail` must have the same origin.
- **Pass the upgrade.** A proxy in front of the server must pass the `Upgrade` and `Connection`
  headers to `/dovetail/ws`.
- **Use HTTPS.** With an `https:` value in `KB_PUBLIC_URL`, the cookies get the `Secure` flag.

## Your own Vercel project

A team can deploy Lumberyard to its own Vercel project with these steps, and link its own Neon
database. The bill of the team then pays for it. For a host with Docker, see [Docker](docker.md).

## One Node process

Build the app with `pnpm build:app`. Then start the server with `pnpm --filter lumberyard-server
start`. The timers of the server do the timed work.
