---
task: onboarding-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: 2662873    # HEAD when the review started
verdict: changes-requested   # approved | changes-requested
---

# Code review: onboarding-ui, round 1

## Reviewed

- `git diff main...2662873`: 28 files, +1124 / -56 lines
- build: built (the existing chunk-size warning only); test: API 0 failed, web 80 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `accb860` | 1. `http.js` | conforms |
| 2 | `d1f0d4c` | 2. Household store | conforms; the shared promise and the retry after a failure work as the plan says; T1–T3 cover them |
| 3 | `96610fd` | 3. Rooms and chores stores | conforms; `config.js` and its test are removed (T15); the changed existing tests are allowed by TEST-7 |
| 4 | `4eb58b9` | 8. Translations and `.env.example` | conforms; same keys in both languages; Romanian plurals are correct; the order change is justified |
| 5 | `bc3e094` | 6. Onboarding page (+ route) | conforms to the plan, except F1; moving the route here is justified |
| 6 | `c54d65b` | 4. Router | conforms; `auth.user` is always set where `ensureLoaded` runs |
| 7 | `326fce5` | 5. App shell gate | the `retrying` deviation is justified; see F2 for the open edge the dev log names |
| 8 | `a9be47d` | 7. Settings | conforms |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | major | `web/src/views/OnboardingView.vue:56` | `submit()` does not check `pending`. `:loading` on the button only blocks pointer clicks (`.v-btn--loading { pointer-events: none }`); the button is not `disabled`, so pressing Enter in the name field while the POST is pending submits the form again. A second `POST /api/households` creates a duplicate household and counts towards the 10-household limit. | TEST-3 (data) | Return at the start of `submit()` while `pending` is true. Add a test where `post` stays pending, the form is submitted twice and `post` is called once |
| F2 | minor | `web/src/App.vue:20` | The dev log names this edge. While the profile error shows, a navigation link starts the guard, which puts the store in `loading`. The gate drops (`retrying` is false), so the current page renders without a household until `/me` answers. On Rooms, that briefly shows the rooms load error. | — | Keep the gate up while a reload that follows an error is in progress, for example by gating on `state === "error"` or on `loading` after an error. Otherwise record it in `tech-debt.md` with a `TODO(TD-onboarding-ui-<n>)` |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (the task adds none; the `config.js` TODO left with the file)
- Accepted as debt in this review: none

## Decision

changes-requested: F1 goes back to task-development. Fix F2 or record it as debt in the same round.
