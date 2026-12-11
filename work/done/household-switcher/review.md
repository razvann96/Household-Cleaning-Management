---
task: household-switcher
artifact: review
round: 1
plan_version: 1
reviewed_commit: ededde5    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: household-switcher, round 1

## Reviewed

- `git diff main...ededde5`: 24 files, +1014 / -28 lines (12 production files incl. 2 translation files, 7 test files, 5 task files)
- build: succeeded; test: API 243 passed, 0 failed; web 364 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `baa2374` | 1. Validation, 2. User store, 3. `me.js` | conforms; merging the three steps is justified (GIT-3). Type check before `ID_PATTERN` (SEC-9); membership check and write in one transaction (DATA-5); the 403 path writes nothing, also for other fields in the same body (tested) |
| 2 | `8ec3a1a` | 4. Household list | conforms; only IDs from the caller's profile are read (SEC-5); `members[uid]` is read only after the `memberIds` check, and both fields are written together in the invite and create transactions; explicit pick (API-9) |
| 3 | `af42b27` | 5. Digest | conforms; `listPushTargets` builds profiles through `toProfile`, so the digest gets the resolved ID; the membership check stays |
| 4 | `99e6bfb` | 6. Web household store | conforms; `currentId` mirrors R4; `select` takes the ID from the answer and changes nothing on a rejection (T7) |
| 5 | `ea53476` | 7. Switcher, 8. Navigation, 10. Messages | conforms; both deviations (load watch in `AppNavigation`, the fewer-than-two guard) are recorded and stay in the planned files; controlled `v-select` keeps A on a failure (T11) |
| 6 | `287d554` | 9. `JoinView.vue` | conforms; reusing `enter()` shares the accept, the resets and the error mapping; a non-member's flow is unchanged (the API's link sets current) |
| 7 | `c4d1bae` | self-check VUE-6 | justified deviation: `comfortable` (48px) instead of `compact`; the 56px extension row is left for the 360px check in task-testing |
| 8 | `65f9fac` | gap from increment 6 | conforms; Open Today is hidden after a final message, as the Join button is |

Every plan step has an increment. Size: about 247 production lines in 10 code files plus 2 translation files, no new dependency (within budget).

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/views/JoinView.vue:80` | When a member's accept succeeds but the following `PATCH /me` fails, the page says "You could not join the household.", although they are a member and only the switch failed | VUE-5 | none required; accepted (the reason line is still shown) |
| F2 | nit | `web/src/stores/household.js:91` | `loadHouseholds()` has no guard against an older response that resolves after a newer one (for example a sign-out and sign-in during the request), so the list could briefly belong to the previous call | — | none required; accepted (same pattern as `load`'s "unlikely" note; the list holds only names and roles) |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none planned, none found in the diff)
- Accepted as debt in this review: F1, F2 (nits, no tech-debt row needed)

## Decision

Approved: continue with task-testing, including the manual 360px check of the phone app-bar row (VUE-6).
