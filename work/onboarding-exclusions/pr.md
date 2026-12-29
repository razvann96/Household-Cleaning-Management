---
task: onboarding-exclusions
artifact: pr
branch: onboarding-exclusions
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/93
---

# feat(onboarding-exclusions): leave rooms, appliances and chores out when creating a household

## Summary

`POST /api/households` accepts an optional `exclude: { rooms, appliances, chores }`, so a new household starts with only the items of the chosen template that the user wants. This is the API half of roadmap item 22; the onboarding tick list (`onboarding-tick-list`) follows. Without `exclude` the household is the whole template, as before.

## Changes

- `api/src/catalog/build.js`: `templateIds` (the room, appliance and chore IDs a template has); `buildNewHousehold` filters excluded rooms, appliances and chores before scheduling, so `choreCount` and the first due days stay consistent. An excluded room or appliance drops its chores; redundant entries are accepted.
- `api/src/validation/households.js`: `checkExclude` validates shape, entry types, a 200-entry cap, unknown IDs and "every room excluded" (400 `fields.exclude`, before any write).
- `api/src/routes/households.js`: passes the template's ID index to the parser and `exclude` to the build.
- Tests: `api/test/catalog-build.test.js` (T1), `api/test/households-write.test.js` (T2-T4).
- No web change, no new field, no dependency.

## How to test

```bash
npm --prefix api ci
npm --prefix api test
npm --prefix api run lint
```

Manual: `POST /api/households` with the house template and `exclude: { rooms: ["bedroom-2"] }` gives 201 and 10 rooms; `rooms: ["attic"]` gives 400 on `exclude` and the profile's household list is unchanged.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (270 passed, lint clean) |

## Tech debt

- None

## Follow-ups

- onboarding-tick-list: untick rooms, appliances and chores on the onboarding page, sent as `exclude`
