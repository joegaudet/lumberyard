# API tokens

An agent can read the comments and the notes with a read-only API token.

## Make a token

```sh
pnpm --filter lumberyard-server token ci-bot
```

The script prints the token and an entry for `KB_API_TOKENS`. Give the token to the agent. Add
the entry to `KB_API_TOKENS` (`<name>:<sha256 hex of the token>`, with commas between the
entries), then restart the server. To remove a token, remove its entry.

## Use the token

The agent sends the token in the `Authorization` header. The token gives read access to these
routes only, as the user `agent:<name>`:

- `GET /api/threads`
- `GET /api/documents`
- `GET /api/documents/<id>`

```sh
curl -H "Authorization: Bearer $KB_TOKEN" \
  'https://lumberyard.example.com/api/threads?page=millwork/prd/2026-11-20-codegen&state=open'
```

A token does not give a write, a publish, `/api/me`, `/api/token` or a Dovetail connection. The
server keeps only the sha256 of the token, and compares the hashes in constant time.

## The JSON:API contract

The answers are JSON:API documents. `contract/openapi.json` is the contract of the resources:

| Resource         | Route                                           |
| ---------------- | ----------------------------------------------- |
| `comment-thread` | `GET /api/threads?page=<page id>&state=open`    |
| `comment`        | In `included` of `GET /api/threads`             |
| `user`           | In `included`                                   |
| `document`       | `GET /api/documents`, `GET /api/documents/<id>` |

`page` and `state` are optional. The routes of an installed tenant are under
`/api/orgs/<slug>/`. The same routes under `/api/` are the routes of the configured tenant.

The app reads the same contract: Millwork codegen writes `app/app/generated` from
`contract/openapi.json`. Run `pnpm --filter kb codegen` after each change of the contract.
