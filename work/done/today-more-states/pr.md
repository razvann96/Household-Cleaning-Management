---
task: today-more-states
artifact: pr
branch: today-more-states
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/30
---

# feat(today): record partly done, skip, postpone and yesterday from today

## Summary

Until now a Today row offered only Done. Each row, in the plan and in "If you have more time", now has a ⋮ menu that records the chore as partly done, skipped, postponed to a chosen day (tomorrow … +30 days) or done yesterday. Each action can be undone from the snackbar, as Done can. All new text is in Romanian and English; the API is unchanged.

## Changes

- `web/src/planActions.js` (new): pure helpers that map an action to its completion body (`partial`, `skipped`, `postponed` with `until`, `done` with `on` = the plan's day − 1), the postpone presets and range (tomorrow … +30 days, from the plan's day through `days.js`), and the snackbar notice, with the day shown in UTC so it never shifts with the browser's time zone (D99).
- `web/src/components/PlanRow.vue`: a 44 × 44 ⋮ `v-menu` after Done, labelled "Actions for <title>", with Partly done, Skip, Postpone… and Did it yesterday; it is disabled while the row's request runs.
- `web/src/components/PostponeDialog.vue` (new): presets Tomorrow, In 3 days and Next week, a native date field limited to tomorrow … +30 days, Cancel and Postpone; a day outside the range sends nothing and shows an error.
- `web/src/stores/plan.js`: `complete(chore, body = { status: "done" })` sends any completion body; the pending, refresh and 409 paths are unchanged.
- `web/src/views/TodayView.vue`: one `onRecord` path for all actions; the snackbar text depends on the action (for example "<title> postponed to Thu, Dec 10"); Undo deletes the returned completion for every action; a 409 says "already recorded today", or "yesterday" for Did it yesterday.
- `web/src/i18n/locales/today/{ro,en}.json`: menu, dialog, notice and error texts; `today.completed` → `today.notice.done`, `today.alreadyDone` → `today.alreadyRecorded.{today,yesterday}`.
- Tests: `web/src/__tests__/planActions.spec.js` (new) and new cases in `web/src/views/__tests__/TodayView.spec.js` (menu, each action, postpone range, 409 by day, pending row, English).
- Size: 300 changed production code lines in 7 files, no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Expected: API 143 passed, web 161 passed.

Manual checks (with the emulators, seeded data, the API and the web app running, signed in as a demo user):

- Open ⋮ on a plan row and on a row in "If you have more time": the four items show.
- Skip and Partly done: one POST with `skipped` / `partial`, the row leaves, the plan is fetched again, the snackbar names the action; Undo puts the chore back.
- Postpone… → In 3 days: the POST carries `until` = today + 3 and the snackbar names the day. A day after +30, today or an empty field: nothing is sent and the field shows an error.
- Did it yesterday: the POST carries `on` = yesterday; Undo deletes yesterday's completion.
- Record the chore elsewhere first: the 409 says "already recorded today" (or "yesterday" for Did it yesterday) and the plan refreshes.
- While a request is slow, the row's Done and ⋮ are disabled.
- Switch to English: every new label, preset and message is in English. Done and Undo work as before.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- today-past-days: record a completion for any of the last 7 days, not only yesterday.
- Known issue (low, KI-today-ui-1 worse): at 360 px the ⋮ button often wraps alone onto the next line, away from Done; nothing overflows.
- Known issue (low): "Did it yesterday" on a chore with fixed repeat days can leave it due today (API scheduling; the refresh shows it).
- Review nit F1: the postpone range error stays after a valid day is picked, until Postpone is tapped again.
