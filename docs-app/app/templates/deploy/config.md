# Config and Secrets

The server reads its config from environment variables. These are the variables of a
production deploy. `server/README.md` lists each variable.

## Required

| Variable        | Value                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`      | `production`.                                                                                                  |
| `DATABASE_URL`  | The Postgres URL. The server makes and updates its tables at the start. Without it, the server does not start. |
| `KB_PUBLIC_URL` | The public origin of the app. The GitHub callback and the origin check use it.                                 |
| `KB_SECRET`     | The key of the session cookie and the Dovetail tokens. At least 32 characters.                                 |
| `KB_INDEX`      | The path or the URL of `index.json`.                                                                           |
| `KB_EDITORS`    | GitHub logins, with commas between them: the editors of the configured tenant.                                 |

Make `KB_SECRET` with `openssl rand -base64 48`. If you change it, all users must sign in again.

## Optional

| Variable             | Value                                                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `KB_PEOPLE`          | The path of `people.json`, for the notifications of the page owners.                                                             |
| `KB_PUBLIC_COMMENTS` | `1`: each signed-in user can read the comments and the notes.                                                                    |
| `KB_API_TOKENS`      | The read-only tokens of the agents. See [API tokens](../agents/api-tokens.md).                                                   |
| `KB_FLAGS`           | A Benchdog flag set. See [Feature flags](../concepts/feature-flags.md).                                                          |
| `KB_BUS`             | `1`: the instances share a bus. `vercel.ts` sets it.                                                                             |
| `CRON_SECRET`        | The bearer token of the cron routes. Vercel sets it and sends it.                                                                |
| `KB_WORKBENCH_REPO`  | The repo of the notes of the project `workbench`.                                                                                |
| `KB_RECORD`          | `postgres` or `claude`: the record setting of each tenant of your own deploy. See [Storage modes](../concepts/storage-modes.md). |
| `KB_DATABASE_KEY`    | At least 32 characters: the key that seals the URL of each team database. Without it, an owner cannot link one.                  |

The variables of the GitHub App are on the [GitHub App](github-app.md) page.

## Never in production

- `KB_DEV_LOGIN=1` adds `POST /auth/dev`. The server does not start with it when
  `NODE_ENV=production`.
- `KB_LOAD_SECRET` adds the seed routes of the load test. Remove it after the test.

## Secrets

Keep these values secret: `KB_SECRET`, `DATABASE_URL`, `GITHUB_CLIENT_SECRET`,
`GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_WEBHOOK_SECRET`, `GITHUB_TOKEN`, `CRON_SECRET`,
`KB_DATABASE_KEY` and `KB_LOAD_SECRET`. The server keeps only the sha256 of each API token.
