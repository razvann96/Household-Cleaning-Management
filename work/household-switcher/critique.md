---
task: household-switcher
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: household-switcher, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 each map to a step and a test (T1–T12, `locales.spec.js` for R11) |
| One logical increment; existing behavior keeps working | pass | profiles without `currentHouseholdId` resolve to the last ID (D83); profile assertions in `me.test.js`, `me-export.test.js`, `households-write.test.js` check fields, not whole objects with households; no API test fakes `updateProfile` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~200–230 lines in 10 code files plus two locale JSON files (data, as in earlier tasks); no dependency; R5 split named as the fallback |
| Testable: essential tests mapped to requirements, commands given | pass | one success test per requirement, plus 400/403-no-write (SEC) and failed switch (R9); commands and one manual 360px check |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for R4 resolution, the transactional membership check and the list read |
| Follows `docs/standards/` (rule IDs) | pass | SEC-5, SEC-9, SEC-12, API-5, API-9, DATA-5, VUE-5, VUE-6 exist and are applied correctly |
| Consistent with `docs/ARCHITECTURE.md` | pass | D83 becomes the fallback, D129 and D177 unchanged (join sets the choice only when appended, matching `linkHouseholdInTransaction`); the household store still imports no other store (resets happen in the component and view) |
| No over-engineering | pass | one optional field, one read route, one component |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `getAll(...refs)` keeps order and has the empty guard; membership is checked on the snapshot read in the same transaction; `GET /households` reads only IDs from the caller's own profile and picks `id`, `name`, `role` (no members map) |
| Risks identified | pass | stale membership before `members-manage-api`, the 48px phone row, two tabs |

Verified in code: `toProfile`, `updateProfile`, `linkHouseholdInTransaction` (callers `createHousehold`, `acceptInvite` only after the member check) in `api/src/db/users.js`; `ID_PATTERN` in `api/src/db/firestore.js`; `POST /` without `requireMember` in `api/src/routes/households.js:153`; `digest/run.js:30`; `rooms.reset()`/`chores.reset()`; `failureMessage` in `web/src/apiErrors.js`; `messageOf` and the two `openToday` uses in `JoinView.vue`; drawer `v-else` in `AppNavigation.vue`, so only one switcher mounts at a time; Today depends only on the plan store.

## Required changes

None.

## Suggestions

- Step 8: `showSwitcher` uses `householdIds.length >= 2`, but a failed `loadHouseholds()` leaves `households` empty until the next load, so the phone row stays empty for the session. Base `showSwitcher` on `household.households.length >= 2` and keep the watch that loads the list in the navigation (or the store), not only inside the switcher.
- Step 9: `JoinView.vue` binds `openToday` at lines 106 and 143. Give the final-message button its own plain `router.push` handler (or rename the new one) so only the already-member button runs accept-then-select.

## Decision

Approved: development can start.
