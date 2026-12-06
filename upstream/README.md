# Changes for other Workbench repos

Lumberyard (the live knowledge base) needs one change in another repo. It is here as a patch series, because
the session that made it could not push to that repo. Apply the series on the `main` of the repo,
run the gates of the repo, and open a pull request. Then delete this folder.

| Repo               | Base               | Patches     | What they add                                                                                                                                                                                             |
| ------------------ | ------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| joegaudet/skillsaw | `d1ef749` (v0.5.0) | `skillsaw/` | The `note` kind: a page that a person writes. `skillsaw note new / build / check`, `docs/notes/<date>-<slug>/`, rank 3 in the tree, statuses draft, in review, current and superseded. A minor changeset. |

```sh
cd ~/dev/skillsaw && git switch -c kb-note-kind d1ef749
git am ~/dev/lumberyard/upstream/skillsaw/*.patch
```

The results of the gates when the patches were made: build, typecheck and format check pass.
Vitest: 1133 pass, and 1 test skips (the video test skips with no `espeak-ng`, as on `main`).
Script tests: 124 pass.

Lumberyard does not need this release to run. When Skillsaw has the `note` kind on npm,
`skillsaw tree` finds the notes that the app publishes.

The Dovetail changes are in Dovetail 1.1 (its pull request 11): `<Editor @extensions>`, the
`editor` block param, and `threads.edit`, `threads.remove` and `threads.removeThread`. With
them, the app can show the comment marks of a note in its own extension, and let the authors
edit and delete their comments on a note.
