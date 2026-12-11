---
task: history-photo-actions
artifact: review
round: 1
plan_version: 1
reviewed_commit: 9382b6a    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: history-photo-actions, round 1

## Reviewed

- `git diff main...9382b6a`: 14 files, +807 / -8 lines (production: 8 files, 213 changed lines)
- build: succeeded; test: api 235 passed, 0 failed; web 328 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `17ab657` | 1. `photos.js` | conforms: `removePhoto` on `photoPath`; `canHavePhoto` keeps the menu on a skipped row with a photo (R1) |
| 2 | `151769e` | 2. History store `setPhoto` | conforms: new array, new object for the matching ID (JS-8, VUE-2); an unlisted ID is left alone |
| 3 | `ad4b83e` | 3, 4, 6, 7 | conforms; see F1 (nit). `pickImage()` runs before the first `await`; props read at tap time; snackbar after the state chain; 7 keys in ro and en (VUE-5). The 404-as-removed deviation is justified (critique suggestion, user's request) and covered by T7. One commit for four steps is justified (GIT-3) |
| 4 | `80409e6` | 5. `HistoryPhoto.vue` | conforms: only the `TODO(TD-completion-photo-ui-1)` line removed |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/HistoryPhotoMenu.vue:55–63` | The 404 branch repeats the success lines (`setPhoto(null)` and the "removed" message) | — | Optional: catch only the non-404 failures, for example `await removePhoto(...).catch((e) => { if (!(e instanceof ApiError && e.status === 404)) throw e; })`, so the success lines appear once |

Checked with no finding:

- Correctness: removing the photo of a skipped row makes `canHavePhoto` false, so the menu unmounts. This happens on the next render, after the synchronous `emit`, so the message still reaches the page. `null` unmounts `HistoryPhoto`, which revokes its URL. `busy` disables the ⋮ during a request.
- Security: no new endpoint or data. The path is built from server IDs, and any member may change a photo (D78).
- Tests: T1–T7 map to R1–R8. Teleported content is cleared in `afterEach`. Only `pickImage` and `uploadPhoto` are mocked, so `removePhoto` and `canHavePhoto` run for real (TEST-5).
- Budget: 213 production lines (the plan estimated about 160) in 8 files, with no dependency. This fits.
- Leftovers: none (no debug output and no unused imports).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added). TD-completion-photo-ui-1 is closed in `80409e6`.
- Accepted as debt in this review: none (F1 is an optional nit)

## Decision

Approved: continue with task-testing.
