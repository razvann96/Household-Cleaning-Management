---
task: realtime-today
artifact: pr
branch: realtime-today
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/36
---

# feat(today): refresh the Today plan live from Firestore listeners

## Summary

When another member (or the same member on another device) records, undoes, adds, edits or deletes a chore, the open Today page refreshes its plan by itself within a few seconds, with no reload and no spinner. The browser only reads Firestore (members' chores and completions); the plan is still computed by the API. A small chip shows "Live" or "Updates paused". Bonus +5 of stage 10.

## Changes

- `firestore.rules`: the deny-all rule is replaced by read-only access to `households/{h}/chores` and `households/{h}/completions` for signed-in members (a `get()` of the household's `memberIds`); every write and every other path stay denied (SEC-11, SEC-12).
- `web/src/firebase.js`, `web/.env.example`: one lazy Firebase app shared by Auth and the new `getAppDb()`; in development it connects to the Firestore emulator from `VITE_FIRESTORE_EMULATOR_HOST`, and a production build contains no emulator call.
- `web/src/householdListener.js` (new): `watchHousehold()` opens two `onSnapshot` listeners (chores; completions from the start of the plan's day), ignores the first snapshots, debounces later changes (1 s) into one `onChange`, reports `onReady`/`onError` and returns `stop()`.
- `web/src/livePlan.js` (new): composable `useLivePlan()` starts the listeners while Today shows a loaded plan, refetches through the plan store's silent `refresh()` (now exported from `web/src/stores/plan.js`) and stops them on unmount, sign-out, a household or day change, or an error.
- `web/src/views/TodayView.vue`, `web/src/i18n/locales/today/{ro,en}.json`: the "Actualizat live" / "Live" and "Actualizări oprite" / "Updates paused" chip.
- Tests: rules tests with `@firebase/rules-unit-testing` 6 (new dev dependencies `@firebase/rules-unit-testing` and `firebase` in `api/`) in `api/test/firestore-rules-members.test.js`; web tests for the emulator parser, the listener module, the Today view (live refetch, chip, error) and the translations.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators seeded with `run seed:catalog` and `run seed`, `web/.env.local` from `web/.env.example` including `VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`, API and web app started):

- Sign in as a member and open Today: the chip reads "Actualizat live".
- From a second window or through the API as another member of the same household, mark a chore done, undo it, change a chore's minutes, add and delete a chore: the open Today page updates within about 1.5 s, with no reload and no spinner.
- Leave Today or sign out, then change a chore: no plan request comes from that window.
- With deny-all rules loaded in the emulator, Today shows "Actualizări oprite"; the plan, Done and Undo keep working, and no error replaces the page.
- Switch to English: "Live" / "Updates paused"; no horizontal scroll at 360 px.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 158, web 241) |

## Tech debt

- None as placeholders. Accepted in review: `TodayView.vue` is 229 lines, past VUE-1's ~200 (split the header in a later task); the new dev dependencies add 5 high `npm audit` findings in the `@grpc/grpc-js` chain, dev only (`npm audit --omit=dev` reports 0).
- Known limitations (to record in `docs/KNOWN_ISSUES.md`): until the rules are deployed, the real project keeps deny-all, so production shows "Updates paused"; a failed silent refetch or a lost connection leaves the chip on "Live"; a removed member's listener is denied only at the next change.

## Follow-ups

- realtime-other-pages: the same listen-then-refetch on Rooms, Room, All chores and History.
- deploy: deploy `firestore.rules` to the real project.
