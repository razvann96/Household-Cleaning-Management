---
task: chore-form-more-options
artifact: review
round: 2
plan_version: 1
reviewed_commit: 513268c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chore-form-more-options, round 2

## Reviewed

- `git diff main...513268c`: 11 files, +674 / -65 lines (production 480 changed lines in 9 files, 428 without the locale files; tests 249); API untouched
- build: built (Vite chunk size warning only); test: web 136 passed, 0 failed (API not run: no API change); lint: no problems (api and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `6cc8b2f` … `ad00fa0` | steps 1–6 | reviewed in round 1, unchanged |
| 7 | `ef05687` | F3 | conforms; `LEVELS` exported beside `NOTIFY`, local copy removed |
| 8 | `fd47c5d` | F4 | conforms; reviewer's wording |
| 9 | `54b15d9` | F2 | conforms; visible caption per toggle, `role="group"` + `aria-labelledby` with `useId()` ids; caption outside `v-input`, so the message stays under the toggle; T6 checks text and link |
| 10 | `5439e64` | F1 | conforms; markup and test ids moved unchanged into `ChoreRepeatFields.vue` (45 lines), `defineModel` for `repeat` and `everyDays`, only the `everyDays` error key passed; dialog 213 → 184 lines; existing repeat and fixed-chore tests pass unchanged; see F5 |

Every finding of round 1 has an increment; the extra file and lines are recorded in `dev-log.md` under the budget overrun the user accepted.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/ChoreFormDialog.vue` | fixed: 184 lines | VUE-1 | none |
| F2 | minor | `web/src/components/ChoreMoreOptions.vue` | fixed: captions name the toggles on screen and for screen readers; task-testing still checks 360 px | VUE-6 | none |
| F3 | nit | `web/src/choreForm.js:8` | fixed | JS-6 | none |
| F4 | nit | `web/src/i18n/locales/rooms/ro.json` | fixed | VUE-5 | none |
| F5 | nit | `work/chore-form-more-options/dev-log.md` (increment 10) | says "about 50 more" production lines; the diff grew from 385 to 480 changed lines (the moved markup counts on both sides) | – | none required; task-gitops reports 480 in `pr.md` |

Checked without finding: `ChoreRepeatFields` keeps `v-if="repeat === 'elastic'"` and the fixed chore's text; an absent `errors.everyDays` falls back to `null` (no message); no new input, request or `v-html`; no debug output or dead code.

## Previous findings

| ID | Status |
| --- | --- |
| F1 | fixed in `5439e64` |
| F2 | fixed in `54b15d9` |
| F3 | fixed in `ef05687` |
| F4 | fixed in `fd47c5d` |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholder)
- Accepted as debt in this review: none (F5 nit, accepted)

## Decision

Approved: continue with task-testing.
