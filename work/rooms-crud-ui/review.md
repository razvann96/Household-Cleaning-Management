---
task: rooms-crud-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: ea2e8e6    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: rooms-crud-ui, round 1

## Reviewed

- `git diff main...ea2e8e6`: 18 files, +1151 / -15 lines (web code, tests and translations 13 files +709 / -15; the rest task files)
- build: built (existing chunk-size warning only); test: 94 passed, 0 failed (18 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `568b3d5` | 1. HTTP client | conforms; T1 also checks the query is kept and no body is sent |
| 2 | `a9f4f3e` | 2. Chores store | conforms; copies, not mutation (JS-8); `room?.id` safe for chores without a room |
| 3 | `754e5c2` | 3. Rooms store | conforms to the snippet; stores change only after the awaited request (R9); `roomsPath` at module level is justified |
| 4 | `c716237` | 8. Translations | conforms; same keys in ro/en (`locales.spec`); 3 plural forms; order change justified |
| 5 | `8328d78` | 4. RoomFormDialog + 7. RoomsView | conforms; critique suggestion taken (`pickType` keeps a typed name); merged steps justified (dialog tested through RoomsView); see F2 |
| 6 | `f8e8a14` | 6. RoomView (rename) | conforms; dialogs outside the state branches (R7) |
| 7 | `6a7619d` | 5. RoomDeleteDialog + 6. RoomView (delete) | conforms; `cascade` from the count shown; `deleting` emitted on every failure; `leaving` in `loading`/`notFound`; T11 observes every `h1` |
| — | `12aa4d7`, `e919a94`, `ea2e8e6` | dev log | size overrun (378 vs ~300 lines, Prettier formatting, no extra scope) recorded and accepted by the user; every component under 200 lines (VUE-1) |

Every plan step has an increment; every deviation is justified in `dev-log.md`.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/__tests__/RoomView.spec.js:85`, `RoomsView.spec.js:78` | The specs now mount with `attachTo: document.body`, but cleanup only clears `document.body.innerHTML`; the Vue apps (and Vuetify overlay listeners) stay mounted between tests | TEST-4 | Optional: `enableAutoUnmount(afterEach)` from `@vue/test-utils` (or `wrapper.unmount()`) next to the existing cleanup |
| F2 | nit | `web/src/components/RoomFormDialog.vue:123` | In create mode `autofocus` puts the focus on the name field, after the required type select that must be filled first | VUE-6 | Optional: autofocus the name only in rename mode (`:autofocus="!!room"`); check in task-testing |

Checked without findings: error mapping (`fields.name` vs everything else, no API text shown, VUE-5/VUE-7); the 409 retry path keeps the dialog mounted through the chores reload and never cascades without the cascade wording shown (R7); delete after unmount uses the captured router (R8); the API's `?cascade=true` exact match, `checkName` 1–60 trimmed, `checkLocale` and `listChores` (all chores, so the shown count matches the API's 409 check); writes only through the stores and `http.js` (VUE-2, VUE-3, SEC-12); 44 px buttons (VUE-6); no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; none in the diff)
- Accepted as debt in this review: none (F1, F2 are optional nits)

## Decision

approved: continue with task-testing. Manual checks carried over: Cancel focus on opening the delete dialog, 360 px layout of both dialogs, no scrim or scroll lock left on `/rooms` after a delete, and F2.
