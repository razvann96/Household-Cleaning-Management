---
task: today-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: 3e34afa    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: today-ui, round 1

## Reviewed

- `git diff main...3e34afa`: 14 files, +1171 / -4 lines (production code: 5 code files, 317 changed lines, plus 2 JSON files, 38 lines)
- build: built (the existing chunk-size warning only); test: API 143 passed, 0 failed; web 150 passed, 0 failed (21 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `29598be` | 1. Store `plan.js` | conforms: `latest` guard, `refresh()` never rejects and is started without await, `drop` before `refresh`, 409 refreshes and rethrows, `undo` rethrows non-404 before refreshing; T1–T4 present |
| 2 | `9d4f501` | 2. `PlanRow.vue` | conforms: 44 px Done, disabled and loading while pending, `aria-label` contains the visible text (WCAG label-in-name), due text plus supporting colour |
| 3 | `39ed560` | 5. Texts | conforms: 13 keys, same in both languages (T12); Romanian wording natural; order deviation justified |
| 4 | `ac3388d` | 3. Page and 4. Router | conforms: lazy route with `requiresAuth` (VUE-4), snackbar outside the state branches with `:key` remount, later panel lazy (T6 proves it, no fallback needed); merging steps 3 and 4 and the one-line `PlaceholderView` comment are justified |
| 5 | `ca451f8` | 3. Page (fix) | justified deviation: the message moved above the empty state, otherwise a failed Undo or a 409 on the last chore was silent (R7, R8); new test fails before and passes after; `:icon="false"` justified |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/TodayView.vue`, `web/src/stores/plan.js` | 317 changed production code lines against "about 300" (plan estimate ~290); within "about", and the overshoot comes from the justified fix in increment 5 | AGENTS.md increment budget | none; noted so task-gitops can mention it in `pr.md` |
| F2 | nit | `web/src/stores/plan.js:31-43` | if a POST started on an earlier visit succeeds while `load()` runs, `load()`'s answer is discarded by the `latest` guard and `state` becomes `loaded` with the previous plan until the refresh answers; if that refresh fails, the older plan stays shown. Only reachable with leave-and-return during a pending POST plus a failed GET; same outcome as the accepted silent-refresh risk in the plan | — | none; accepted with the plan's Risks |

## Previous findings

None: first round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no new placeholder; `TODO(TD-web-layout-shell-1)` in `PlaceholderView.vue` and the router comment now name History only, as `tech-debt.md` says)
- Accepted as debt in this review: none (F1 and F2 need no change)

## Decision

approved: no blocker or major finding. Correctness, error handling (R7–R10), the interfaces of the plan, i18n (VUE-5), touch targets (VUE-6), the single HTTP client (VUE-3) and the store pattern (VUE-2) hold; no debug output or dead code; tests check each requirement once (TEST-3) and no existing test changed (TEST-7). Continue with task-testing; the manual checks in `dev-log.md` (360 px layout, 8 s timer, hover pause, timer restart) remain for it.
