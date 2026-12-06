---
task: chores-fixed-rules
artifact: pr
branch: chores-fixed-rules
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/16
---

# feat(chores): accept custom fixed repeat rules on chore POST

## Summary

A member can create a chore that repeats on fixed calendar days (every Monday, every 2 weeks on Monday, the last day of the month, the first Saturday) by sending an RRULE that passes a strict allow-list. The server computes the rule's first due day and stores it as `recurrence.since`, an anchor that keeps `INTERVAL` > 1 from drifting. This removes TD-chores-write-api-1. No new dependency.

## Changes

- `api/src/validation/rrule.js` (new): `parseRule`, a hand-written allow-list (SEC-9). At most 200 characters, uppercase `NAME=value` parts, no `RRULE:` prefix, no repeated part; `FREQ` DAILY/WEEKLY/MONTHLY/YEARLY plus `INTERVAL` 1–99, `BYDAY` (ordinals only with MONTHLY/YEARLY), `BYMONTHDAY`, `BYMONTH` and `BYSETPOS` (only with another BY part). Returns typed parts or `null`.
- `api/src/recurrence.js`: `firstRuleDay(parts, fromDay, toDay)`, a pure, bounded first-day search that copies `rrule`'s day selection (`rrule` itself walks to the year 9999 when no day matches). `nextDueAt` counts a fixed rule from `since` when present; rules without `since` (catalog, seed) behave as before.
- `api/src/validation/chores.js`: `checkRecurrence` accepts `{ type: "fixed", rule }` and returns `{ type, rule, since }`, where `since` is the first rule day on or after `dueOn` (else today); no day within 730 days answers 400 `fields.recurrence`. A client `since` and extra keys are ignored. The TODO placeholder is removed.
- `api/src/catalog/build.js`: `buildNewChore` sets `nextDueAt` to local midnight of `since` for a fixed chore.
- Tests: `rrule-validation.test.js` (new), `recurrence.test.js` (`firstRuleDay` against `rrule` on 20 rules × 3 start days; `since` keeps the INTERVAL phase), `chores-validation.test.js`, `chores-write.test.js` (POST end to end).

Size: 290 changed production lines in 4 files.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, with the emulators and the API running, POST `/api/households/demo-apartment/chores` as a member:

- `recurrence: { "type": "fixed", "rule": "FREQ=MONTHLY;BYDAY=-1FR" }` → 201, `recurrence.since` = the last Friday on or after today, `nextDueAt` its local midnight.
- `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` with `dueOn` 2026-12-09 → `since` `2026-12-14`.
- `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3`, `RRULE:FREQ=WEEKLY` → 400 `fields.recurrence`.
- `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30` → 400 "The rule has no day in the next 730 days", at once.
- A client-sent `since` is replaced by the server's.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added. Removes TD-chores-write-api-1.
- Accepted in review (F1): `nextOccurrenceDay` still calls `rrule`'s open-ended `after()` from `since`; not on a request path yet, to be bounded in `completions-api`.

## Follow-ups

- chores-edit-api: recompute `since` when the recurrence or `dueOn` changes.
- completions-api: bound the next-day search from `since` (review F1); define completing a fixed chore before `since`.
- task-doc-updates: `README.md` manual check and `docs/TECH_DEBT.md` still describe the removed placeholder refusal.
