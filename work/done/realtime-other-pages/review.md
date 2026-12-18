---
task: realtime-other-pages
artifact: review
round: 1
plan_version: 1
reviewed_commit: 50048a5    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: realtime-other-pages, round 1

## Reviewed

- `git diff main...50048a5`: 20 code and test files, +422 / -32 lines (10 production files, about 150 added lines; within the budget, no new dependency)
- build: succeeds; test: API 263 passed, 0 failed; web 505 passed (62 files), 0 failed; lint: no problems
- e2e: not rerun (dev-log: 1 passed at `df913cc`; nothing in the e2e path changed after it)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `635eacb` | 1. Rules (R1) | conforms: per-document match, read only (SEC-11, SEC-12); T1 covers member get/list, member write, stranger and signed-out list; see F1 |
| 2 | `bad08f0` | 2. Listener variant (R2) | conforms: ready count stays 2, `since` untouched for Today; T2 |
| 3 | `5f5c59f` | 3. Silent refresh (R3) | conforms: `load()`/`reset()` bump `latest` first; `refresh()` skips unless loaded, never rejects; T3/T4 |
| 4 | `8cb7ec7` | 4. Generic composable (R4–R8) | conforms; `day !== undefined` choice (critique suggestion 3) keeps Today's guard; TodayView import moved here for GIT-3 (justified) |
| 5 | `b6df7bb` | 5. `LiveChip.vue` (R7) | conforms: same keys, test id, colours; class falls through; see F2 |
| 6 | `5b3106b` | 6. Pages (R4–R7) + Step 7 specs | conforms: each chip sits outside the page's `v-if` chain; extra listener mocks in `App`/`SignInView` specs justified (both mount `/rooms` signed in); T5–T8 |
| 7 | `df913cc` | 7. Tests (e2e) | conforms: the "Actualizat live" assertion proves the real rules allow the rooms listener |
| 8 | `0eb88ca` | T8 clean-up | conforms: removes an assertion that could not fail |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `firestore.rules:4-5` | The rewrapped header comment has lines of 104 and 118 characters; the rest of the file and the JS sources wrap at about 100 | none | Rewrap the two lines at about 100 characters |
| F2 | nit | `web/src/components/LiveChip.vue:18` | The moved comment still cites "(R8)", realtime-today's requirement; in a shared component it now reads as this task's R8 (listeners stop on unmount) | JS-5 | Drop the requirement ID or write "R8 of realtime-today" |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TODO(TD-realtime-other-pages-1)` in `RoomView.vue`, 214 lines, VUE-1)
- Accepted as debt in this review: F1, F2 (cosmetic; fix with the next change to these files)

## Decision

Approved: no blockers or majors. The accepted risks of the plan (a refetch in flight racing a local write, the chip blinking on `addAppliance`, the `today.live.*` keys shared by four pages, the extra `GET /rooms` on All chores) are implemented as described. Continue with task-testing.
