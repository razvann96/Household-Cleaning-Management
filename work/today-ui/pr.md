---
task: today-ui
artifact: pr
branch: today-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/29
---

# feat(web): show today's plan with one-tap Done and Undo

## Summary

The Today page (`/`) replaces its "coming soon" placeholder: a signed-in member sees the chores that fit today's time budget, with the minutes left, marks one done with one tap and can undo it from a snackbar for about 8 seconds. Chores that do not fit sit in a collapsed "If you have more time (N)" section. All new text is in Romanian and English; the API is unchanged.

## Changes

- `web/src/stores/plan.js` (new): Pinia store `usePlanStore` that loads `GET /households/:id/plan/today`, completes a chore (`POST .../chores/:choreId/completions`, `{ status: "done" }`) and undoes it (`DELETE .../completions/:completionId`). After each write the chore leaves at once and the plan is fetched again silently; only the newest GET may write the plan. A chore's Done is blocked while its POST runs; a 409 (already done today) refreshes the plan; a 404 on undo counts as undone.
- `web/src/components/PlanRow.vue` (new): one planned chore with its title, due badge (text plus colour), room · minutes and a 44 px Done button labelled with the chore's title.
- `web/src/views/TodayView.vue` (new): loading, error with Retry and empty states, the minutes summary, one inline message for failures, the planned rows, the lazy collapsed later section and the Undo snackbar.
- `web/src/router/index.js`: the `today` route loads `TodayView` lazily; History keeps `PlaceholderView` (its `TODO(TD-web-layout-shell-1)` comment now names History only).
- `web/src/i18n/locales/today/{ro,en}.json` (new): the 13 texts of the page.
- Tests: `web/src/stores/__tests__/plan.spec.js` (store: load, double tap, stale refresh, pending chore across refreshes) and `web/src/views/__tests__/TodayView.spec.js` (page: rendering, later section, Done and Undo, errors, Retry, empty plan, English).
- Size: 317 changed production code lines in 5 code files plus 38 JSON lines, slightly over the "about 300" budget because of the fix that keeps the message visible when the plan becomes empty (code review F1).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Expected: API 143 passed, web 150 passed.

Manual checks (with the emulators, seeded data, the API and the web app running, signed in as a demo user):

- Open `/`: the summary shows the minutes left, each row shows title, due badge, room · minutes and a Done button; "If you have more time (N)" shows its rows only after it is opened.
- Tap Done: one POST, the row leaves, the plan is fetched again and a snackbar "<title> done" offers Undo; Undo sends the DELETE and puts the chore back.
- Double-click Done: only one POST.
- Complete a chore elsewhere, then tap Done: "already done today" shows and the plan refreshes.
- With the plan GET failing: the error and Try again show; Try again loads the plan.
- At 360 px: no horizontal scroll; Done, Undo and Try again are at least 44 px high. The snackbar closes after about 8 s, pauses while hovered and restarts on a second Done.
- Switch to English: every new label is in English.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. TD-web-layout-shell-1 (`PlaceholderView`) now covers History only.

## Follow-ups

- today-more-states: a ⋮ menu per row with partial, skipped, postponed (pick the day) and "did it yesterday".
- today-room-checkoff: tick a room's chores, done or skipped, with an optional total time.
- Known issue (low): at 360 px a long title pushes the Done button onto its own line under the title; nothing overflows.
