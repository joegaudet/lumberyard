# Plan and Decisions

The plan and the decisions of Lumberyard are Skillsaw pages in `docs/` of the repo. The site
publishes them at [Plan and decisions](https://ember-workbench.dev/lumberyard/docs/).

## The PRD

- [Lumberyard for many teams](https://ember-workbench.dev/lumberyard/docs/prd/2026-12-06-lumberyard-for-teams/index.html):
  the tenants, the GitHub App, the index of each install, and the load target (NFR-6).

## The ADRs

| ADR                                                                                                              | Decision                                                                     |
| ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [ADR-0001](https://ember-workbench.dev/lumberyard/docs/adr/0001-tenants-share-one-database/index.html)           | Tenants share one database with row-level security.                          |
| [ADR-0002](https://ember-workbench.dev/lumberyard/docs/adr/0002-claude-record-sync-runner/index.html)            | A sync runner in Claude moves the record, and Skillsaw notifies pages.       |
| [ADR-0003](https://ember-workbench.dev/lumberyard/docs/adr/0003-a-github-app-for-each-app/index.html)            | Each app has its own GitHub App.                                             |
| [ADR-0004](https://ember-workbench.dev/lumberyard/docs/adr/0004-https-links-with-desktop-mirror/index.html)      | Links are https URLs with the organization, and desktop apps mirror them.    |
| [ADR-0005](https://ember-workbench.dev/lumberyard/docs/adr/0005-offline-read-cache-in-dovetail/index.html)       | The offline copy is a read cache in Dovetail.                                |
| [ADR-0006](https://ember-workbench.dev/lumberyard/docs/adr/0006-hosted-benchdog/index.html)                      | Benchdog is hosted once for all tenants.                                     |
| [ADR-0007](https://ember-workbench.dev/lumberyard/docs/adr/0007-vercel-functions-with-a-postgres-bus/index.html) | Lumberyard runs on Vercel Functions, and a Postgres bus joins the instances. |
