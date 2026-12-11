# Storage modes

Each tenant chooses where its Postgres runs and what keeps its pages and notes (ADR-0008). Two
settings give four modes. No mode uses an AI API key: the Claude modes use the Claude plan that the
team pays for.

| Mode                         | Postgres                                   | Server                       | Postgres keeps            | Claude keeps    |
| ---------------------------- | ------------------------------------------ | ---------------------------- | ------------------------- | --------------- |
| M-1 Hosted                   | The shared hosted database                 | Hosted                       | Comments, notes and pages | Nothing         |
| M-2 Hosted with Claude       | The shared hosted database                 | Hosted                       | Comments                  | Pages and notes |
| M-3 Own Postgres with Claude | The team database: a URL, Neon or Supabase | Hosted, or your own (Docker) | Comments                  | Pages and notes |
| M-4 Own Postgres             | The team database: a URL, Neon or Supabase | Hosted, or your own (Docker) | Comments, notes and pages | Nothing         |

A new tenant is in M-2.

## The record setting

The record setting is `postgres` or `claude`. It names the store that keeps the pages and the
notes, and that wins a conflict.

- `claude`: the sync runner moves the record between Lumberyard and Claude, and the Claude copy
  wins a conflict.
- `postgres`: Postgres is the record, and the server refuses the sync.

On the hosted deploy, an owner changes the setting of a tenant: the team menu, then **Storage**,
then **Postgres keeps them** or **Claude keeps them** under **Records**. On your own deploy,
`KB_RECORD` sets it for each tenant, and the owners cannot change it.

## The team database

An owner of a hosted tenant can link the Postgres of the team. The tenant then keeps the data that
people write in that database: threads, comments, notes, their changes, the record history and
the sync cursors. The shared database keeps the system rows: the tenant, its members, its repos,
the cache of its pages, its tokens, the notifications and the users.

See [Bring your own Postgres](../deploy/own-postgres.md).

## Your own server

A team can also run Lumberyard on its own infra, from the Docker image. Then all its data is in its
own database. See [Docker](../deploy/docker.md).
