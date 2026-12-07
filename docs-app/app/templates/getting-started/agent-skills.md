# Agent skills

Lumberyard has no agent skills of its own. The repo uses the skills of
[Skillsaw](https://ember-workbench.dev/skillsaw/) for its plan: the PRD and the ADRs in `docs/`
are Skillsaw pages. `.skillsaw/config.json` tells Skillsaw where they are.

An agent can read the comments and the notes of Lumberyard with a read-only API token. See
[API tokens](../agents/api-tokens.md).
