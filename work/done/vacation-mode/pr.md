---
task: vacation-mode
artifact: pr
branch: vacation-mode
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/38
---

# feat(plan): add a per-member vacation mode to the daily plan

## Summary

A member can set an away period (from–to days) in their profile through `PATCH /api/me`. While the member is away, their own plan is empty and the chores assigned to them go to the other members as shared chores. After the member returns, the chores that fell due during the absence are spread over the next `k = min(7, period length)` days instead of all arriving at once. The data stays the same: stored due dates never change, and without an `away` period every plan is unchanged. This is the API only; the web UI is follow-up `vacation-mode-ui`.

## Changes

- `PATCH /api/me` accepts `away: { from, to }` (day keys) or `away: null` to clear it. Validation: two real days, `to` ≥ `from`, at most 90 days long, `to` not before yesterday (UTC), `from` at most 365 days ahead, no extra keys. Otherwise the response is 400 with `fields.away` (`api/src/validation/users.js`). The me router now gets the app clock (`api/src/routes/me.js`, `api/src/app.js`).
- The store returns `away` only when it is set and clears it with `FieldValue.delete()`. The new `getAwayPeriods(uids)` reads only the periods of other members (`api/src/db/users.js`).
- `buildPlan` takes `absences` (uid → period) and stays pure. An away caller gets `chores: []`, `later: []` and `away`. The due chores of an away member become candidates for the other members. On the days after the return, `heldBack` releases the missed chores over `k` days (`api/src/plan.js`).
- The plan route reads the away periods of the other assignees of due chores, only when there are any, and passes them with the caller's own period (`api/src/routes/households.js`).
- Tests: `api/test/me.test.js` (T1, T2), `api/test/plan.test.js` (T3–T6), new `api/test/plan-away-api.test.js` (T7, T8).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, against the emulators with the seeded data. There is no UI yet, so use the API directly:

- `PATCH /api/me` `{ "away": { "from": "<today>", "to": "<today+2>" } }` as one member. `GET .../plan/today` returns an empty plan with `away` for that member, and another member's plan gains the away member's due chores.
- Invalid periods (`to` < `from`, 91 days, ended, an extra key, an impossible day, a non-object) return 400 `fields.away` and change nothing.
- A period that ended yesterday holds back the later missed chores (spread). `{ "away": null }` brings the plan back to the baseline.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- vacation-mode-ui: Away dates in Settings (set, clear) and an away state on Today with the return day.
- household-pause: Pause the whole household (the brief's MVP wording), if still wanted.
