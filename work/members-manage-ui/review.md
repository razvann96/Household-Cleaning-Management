---
task: members-manage-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: 0443114    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: members-manage-ui, round 1

## Reviewed

- `git diff main...0443114`: 18 files, +1278 / -1 lines (production: 6 files, 374 lines, plus 2 locale files)
- build: succeeded; test: API passed (exit 0), web 378 passed, 0 failed (52 files); lint: no problems (api, web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `b09ed30` | 1. Members store | conforms: `memberPath` encodes the uid (SEC-9); `transfer` awaits two reloads that never reject (checked `invites.load`, `household.loadHouseholds`) |
| 2 | `87c0f30` | 2. `household.dropHousehold(id)` | conforms: never rejects, leaves `state`, `loadedFor`, `errorStatus` alone (D84) |
| 3 | `2e0030c` | 3. `householdExit.js` | conforms: drop before reset and replace, so the guard sees the new `currentId`; TODO present |
| 4 | `bc7242a` | 4. `MembersSettings.vue`, 5. `MemberActionDialog.vue` (+ step 6 translations) | conforms; merging the translations into this commit is justified in the dev log. `exitHousehold` runs only after a 204 (the `return` in the `catch` skips it). See F1, F2 |
| 5 | `b0b662b` | 6. Settings and translations | conforms: section before Invites |
| 6 | `4d84ac6` | layout trim (no plan step) | conforms: utility classes instead of a media query; row behaviour at 360 px left to task-testing. Size overrun (374 vs ~300 lines) recorded and accepted by the user (2026-12-11) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/i18n/locales/members/ro.json:22-25` | "Fă-l proprietar", "Fă-l pe {name} proprietar", "Îl faci pe {name} proprietar?" assume a male member; a female member reads wrong. | VUE-5 | Use gender-neutral wording, e.g. action/confirm "Predă proprietatea", label "Predă proprietatea lui {name}", title "Predai proprietatea lui {name}?" (also "Elimini pe {name}?" reads better as "Elimini membrul {name}?"). |
| F2 | minor | `web/src/components/__tests__/MembersSettings.spec.js` (T9) | No test for a failed Leave: that the reason shows in the dialog and `exitHousehold` is not called. The code is correct (the `catch` returns), but this error case protects the local household data (a wrong exit would drop the household from the store). | TEST-3 | Add a case to T9: a rejected `del` shows `member-action-error` and `exitHousehold` is not called. |

No blocker or major findings. Checked and fine: the role-dependent actions (R2, R3), the sole-member note (R6), the heir text fallback (R5), errors inside the dialog with the list unchanged (R7), all text through vue-i18n with matching ro/en keys (R9), no debug output or dead code, no new dependency.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-members-manage-ui-1, R8, in `householdExit.js`)
- Accepted as debt in this review: F1, F2 (cheap to fix; may be fixed before task-gitops instead)

## Decision

approved: continue with task-testing.
