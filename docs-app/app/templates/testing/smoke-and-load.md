# Smoke and Load Tests

## The smoke test

`e2e/smoke.cjs` uses two real browsers on a dev run and the built app. It checks the live
comments on a page, the live text and the comments of a note, the inbox and the toasts. It needs
Playwright with Chromium. It is not in CI: run it for a change of the rooms, the sign-in or the
live views.

```sh
pnpm build:app
pnpm dev &
node e2e/smoke.cjs
```

## The load test

NFR-6 of the PRD: the deploy serves 50 tenants and 500 people online, and 95% of the writes take
200 ms or less. `pnpm --filter lumberyard-server load` runs the load test. Run these commands in
`server/`.

1. Make the test tenants. `DATABASE_URL` is the database of the deploy.

   ```sh
   DATABASE_URL=… pnpm load seed --tenants 50 --people 10
   ```

2. Run the clients. `KB_SECRET` is the secret of the deploy.

   ```sh
   KB_SECRET=… pnpm load run --origin https://lumberyard.ember-workbench.dev --every 10 --for 600
   ```

3. Remove the test tenants, with their data and their people.

   ```sh
   DATABASE_URL=… pnpm load remove
   ```

Each client joins the room of a page in its tenant, writes a thread, then writes one comment each
10 seconds. The tool prints the times at the 50th, 95th and 99th percentile. It passes when each
client joins, each write gets an ack, and the 95th percentile is 200 ms or less.

When you cannot connect to the database, set `KB_LOAD_SECRET` on the deploy, and add
`--origin <deploy>` to the seed. The server of the deploy then seeds its own database. Remove
`KB_LOAD_SECRET` after the test.

## The server tests

```sh
pnpm test
```

The server tests use PGlite in memory, a fake GitHub and the fixtures in `server/test/fixtures/`.
They do not use the network.
