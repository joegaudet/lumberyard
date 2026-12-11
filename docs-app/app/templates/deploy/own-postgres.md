# Bring your own Postgres

An owner of a hosted tenant can link the Postgres of the team (ADR-0008). Your team then pays for
the database, and the data that people write is in it. The server stays hosted.

## Before you start

- You are an owner of the tenant.
- The hosted deploy has `KB_DATABASE_KEY`. Without it, the server answers 503.
- The database is on the public internet. The server refuses a local or private host.
- The database user can make tables and roles. The server runs its migrations on the database.

## Link the database by URL

1. Open the team menu, then **Storage**.
2. Choose **Postgres URL**.
3. Paste the URL, for example
   `postgres://user:password@db.example.com:5432/lumberyard?sslmode=require`.
4. Click **Save**.

The server checks that it can connect. Then it moves the data of the tenant to the database. While
the data moves, the tenant can only read. The dialog shows **Connected** when the move is done.

The **Storage** dialog comes with work item WI-2. Until then, an owner calls the API:

```http
PUT /api/orgs/<org>/storage/database
content-type: application/json

{"provider": "url", "url": "postgres://user:password@db.example.com:5432/lumberyard"}
```

The answer is `202`. `GET /api/orgs/<org>/storage` gives the state: `copying`, `linked` or
`failed`.

## Link with Neon or Supabase

The Neon and Supabase logins come with work items WI-12 and WI-13. With a login, you pick a
project and copy no password. Until then, copy the pooled URL from the console of the provider and
link it by URL.

The screenshots of each step come with the dialog.

## Go back to the hosted database

Choose **Hosted** in the dialog, or send `{"provider": "hosted"}`. The server moves the data back
to the shared database, and removes the link.

## What stays in the shared database

The tenant, its members, its repos, the cache of its pages, its tokens, the notifications and the
users stay in the shared database. The server keeps the URL sealed with `KB_DATABASE_KEY`, and never
sends it to a browser.
