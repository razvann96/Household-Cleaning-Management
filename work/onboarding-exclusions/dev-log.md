---
task: onboarding-exclusions
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: onboarding-exclusions

## Increment 1: plan step 1. `build.js`: the IDs of a template and the filter

- Commit: `0df0100` feat(onboarding-exclusions): filter excluded rooms, appliances and chores when building a household
- Changes: `api/src/catalog/build.js`: `templateIds` (rooms, `<roomId>/<type>` appliances, chore IDs of a template); `buildNewHousehold` takes `exclude = {}` and filters rooms, appliances (helper `withoutExcluded`) and chores before `scheduleChores`; `api/test/catalog-build.test.js`: T1
- Decisions: Sets for rooms, appliances and chores alike (critique suggestion 1); `withoutExcluded` is a small private helper instead of inline filters
- Tests: T1 excluded room, appliance and chore are gone, siblings stay, an unmatched chore ID is ignored, `choreCount` equals the chores, first due days stay inside the first cycle
- Review focus: the redundant-entry cascade (a chore under an excluded room is never matched, never an error)
- Deviation from the plan: none

## Increment 2: plan steps 2 and 3. Parse `exclude` and pass it through the route

- Commit: `851bdf9` (feat(onboarding-exclusions): accept exclude when creating a household)
- Changes: `api/src/validation/households.js`: `checkExclude` and the third parameter `indexOf` of `parseCreateBody`; `api/src/routes/households.js`: passes the template's index (ro names) to the parser; `exclude` reaches the build inside `input`; `api/test/households-write.test.js`: T2, T3, T4
- Decisions: steps 2 and 3 in one commit, because the parser's new parameter is only meaningful with the route (tests pass after each commit either way); array and cap checks run before any entry is read (critique suggestion 3); entry types and lengths are checked before the Set lookups (critique suggestion 2); T3 includes a non-string `type` and a string entry in `appliances`
- Tests: T2 `exclude.rooms` gives 10 rooms and consistent `choreCount`, empty lists give the whole house (T4); T3 12 malformed or unknown `exclude` values answer 400 on `exclude` only, plus every room excluded, and the profile's household list does not change
- Review focus: `checkExclude` (SEC-9: no entry is used before its type and length are checked, cap first); `indexOf` only called for a valid `templateId`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 270 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems |

## Notes for testing

- API only: `POST /api/households` with `exclude: { rooms, appliances: [{ roomId, type }], chores }`; IDs are the template's (`bedroom-2`, `kitchen/fridge` as `{roomId:"kitchen",type:"fridge"}`, `<roomId>--<choreKey>`). The web app does not send it yet.
