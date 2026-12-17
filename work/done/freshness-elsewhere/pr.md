---
task: freshness-elsewhere
artifact: pr
branch: freshness-elsewhere
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/73
---

# feat(today): show the home's freshness on Today and the room's on its page

## Summary

The member sees the whole home's freshness on Today and a room's freshness on its Room page, without opening Rooms (follow-up of room-freshness-tiles, product brief §10, v2). The today-plan response gains `freshness: { percent, level } | null`, scored in the API over every scheduled chore of the household; the Room page computes its room's score in the browser, as Rooms does.

## Changes

- `api/src/freshness.js` (new): a line-for-line port of `web/src/freshness.js` (`scoreOfDue`, `levelOf`, `freshnessOf`: same weights, rounding and 80/50 thresholds); each file's header points at the other, and both must change together (amends D223).
- `api/src/todayPlan.js`: the plan, normal and away, now returns `freshness: freshnessOf(dated)`, over every chore of the household (the same list `GET /chores` returns), so Today's score equals the Rooms "Whole home" score. `null` when no chore is scheduled. No extra Firestore read; the digest ignores the field.
- `web/src/components/FreshnessLine.vue` (new): one compact tinted line, "N % · level" with the existing `.fresh-tint` / `.fresh-<level>` classes; with `home`, prefixed "Home:" and linked to Rooms (44 px target); without a score, "No scheduled chores".
- `web/src/views/TodayView.vue`: the home line above the plan on every loaded plan (with chores, empty or away) that has a score; none on `null` or a load error. It follows Done, Undo and live refreshes, since the plan store replaces the whole plan.
- `web/src/views/RoomView.vue`: the room's line under Rename and Delete (not a link).
- `web/src/i18n/locales/rooms/en.json`, `ro.json`: `rooms.freshness.homeLine` ("Home: {score}", "Casa: {score}"); `web/src/stores/plan.js`: shape comment.
- Tests: `api/test/freshness.test.js` (new), `plan-api.test.js` (25 % on its own household, 40 % on the shared seed, `null` on an unscheduled one), `plan-away-api.test.js`; `TodayView.spec.js` and `RoomView.spec.js`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from the test report), with the emulators seeded and the API and web app running:

- `GET .../plan/today` for `demo-apartment` and `demo-studio` gives 75 and 79 % · okay, equal to a hand calculation over `GET .../chores`; a household with only unscheduled chores gives `"freshness": null` and Today shows no line.
- Today shows "Casa: 75 % · În regulă" (green/amber/red tint by level) above the plan, also above the away card; clicking it opens Rooms, whose "Toată casa" shows the same score.
- "Gata" then "Anulează" on an overdue chore: 75 → 78 → 75 % without a reload; another member completing a chore updates the line live.
- `/rooms/kitchen` shows "65 % · În regulă" right under Rename and Delete; a room with only unscheduled chores reads "No scheduled chores", untinted.
- The line is compact (about 50 px) on Today and the Room page, and stays on one line at 360 px; English reads "Home: 76 % · Okay".

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass (web 495, API 262) |

Round 1 of testing failed on the line's height (81.6 px from the paragraph's browser margin); fixed by `a06d21a` and retested at 49.6 px.

## Tech debt

- TD-freshness-elsewhere-1: `TodayView.vue` (222 lines) and `RoomView.vue` (206) are still past VUE-1's about 200 lines; `docs/TECH_DEBT.md` marks TD-realtime-today-F2 resolved at 190 lines, which is out of date. Removed by a later split of a view's loaded branch into components.

## Follow-ups

- freshness-decay: a time-decay score from `lastDoneAt` and the period, only if wanted.
