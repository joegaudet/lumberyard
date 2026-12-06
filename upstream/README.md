# Changes for other Workbench repos

Lumberyard (the live knowledge base) needs two changes in other repos. They are here as patch series, because
the session that made them could not push to those repos. Apply each series on the `main` of its
repo, run the gates of the repo, and open a pull request. Then delete this folder.

| Repo               | Base               | Patches     | What they add                                                                                                                                                                                             |
| ------------------ | ------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| joegaudet/skillsaw | `d1ef749` (v0.5.0) | `skillsaw/` | The `note` kind: a page that a person writes. `skillsaw note new / build / check`, `docs/notes/<date>-<slug>/`, rank 3 in the tree, statuses draft, in review, current and superseded. A minor changeset. |
| joegaudet/dovetail | `5e2c5fb`          | `dovetail/` | `<Editor @extensions>` and the `editor` block param (ember), and `threads.edit`, `threads.remove` and `threads.removeThread` (tiptap). ADR 0026 (proposed). Minor changesets.                             |

```sh
cd ~/dev/skillsaw && git switch -c kb-note-kind d1ef749
git am ~/dev/lumberyard/upstream/skillsaw/*.patch

cd ~/dev/dovetail && git switch -c kb-editor-extensions 5e2c5fb
git am ~/dev/lumberyard/upstream/dovetail/*.patch
```

The results of the gates when the patches were made:

- Skillsaw: build, typecheck and format check pass. Vitest: 1133 pass, and 1 test skips (the
  video test skips with no `espeak-ng`, as on `main`). Script tests: 124 pass.
- Dovetail: `pnpm gate` passes all 10 steps on each commit. Unit tests: 598 pass. Ember tests:
  101 pass.

Lumberyard does not need these releases to run. It uses Dovetail 1.0.1 from npm. When
Dovetail has the editor changes on npm, the app can show the comment marks of a note in its own
extension, and let the authors edit and delete their comments on a note. When Skillsaw has the
`note` kind on npm, `skillsaw tree` finds the notes that the app publishes.
