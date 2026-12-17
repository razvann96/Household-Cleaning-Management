---
task: room-freshness-tiles
artifact: pr
branch: room-freshness-tiles
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/72
---

# feat(rooms): show room and home freshness on the Rooms page

## Summary

On the Rooms page, each room card and a new "Whole home" sheet show how fresh the room and the home are: a score from 0 to 100 %, a level (Fresh ≥ 80 %, Okay 50–79 %, Needs attention < 50 %) and a light tint of the level's colour, so the rooms that need attention stand out at a glance (product brief §10, v2). The score is computed in the browser from data the page already loads; no API change.

## Changes

- `web/src/freshness.js` (new): pure helper. `scoreOfDue` scores a chore by its due state (upcoming 1, due today 0.5, overdue 0, unscheduled not counted); `freshnessOf` takes the importance-weighted average (importance 1–3, missing → 2), rounded to a whole %; `levelOf` maps the rounded % to a level.
- `web/src/views/RoomsView.vue`: a `freshness` computed (null until the chores are loaded) gives each card a "N % · level" line and the tint classes (the overdue / due-today edge stays); a room with no scheduled chore reads "No scheduled chores" without a tint. The home score is weighted over all scheduled chores of the household, not averaged over rooms.
- `web/src/components/HomeFreshness.vue` (new): the "Whole home" sheet above the cards, with the home %, level and how many rooms need attention; hidden when nothing is scheduled.
- `web/src/styles/utilities.css`: `.fresh-tint` (12 % of the success / warning / error colour over the surface) and the three level classes; tinted cards show the subtitle at full opacity to keep WCAG AA.
- `web/src/i18n/locales/rooms/en.json`, `ro.json`: `rooms.freshness.*`, with the 4-form Romanian plural ("20 de camere necesită atenție").
- Tests: `web/src/__tests__/freshness.spec.js` (new), `RoomsView.spec.js`, i18n `index.spec.js` and the theme contrast test in `vuetify.spec.js` (each palette and mode: card text on each tint ≥ 4.5:1).

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix web run test:e2e
```

Manual checks (from the test report): with the emulators, API and web app running, sign in and open Rooms in a household whose chores are overdue, due today and upcoming, with one room whose chores are all unscheduled.

- Each scored card reads "N % · Fresh / Okay / Needs attention" with a green / amber / red tint; the unscheduled room reads "No scheduled chores", untinted; the "Whole home" sheet above the cards shows the home % and "1 room needs attention".
- Values match a hand calculation from `GET .../chores` (due × importance); checked on the seeded demo household (home 75 %).
- Teal, Sage and Lavender, light and dark: text on tinted cards measured at 12.6–13.9:1; the hover and focus overlay still shows.
- If the chores request fails or is still pending, the rooms are listed without scores, tints or the home sheet.
- Romanian texts: "Toată casa", "Necesită atenție", "1 cameră necesită atenție"; at 360 px width the sheet sits above the cards with no horizontal overflow.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (web 491, API 257, e2e 1) |

## Tech debt

- None

Known issues recorded by testing (low): untinted room cards keep the medium-emphasis subtitle at 4.30:1 in light mode (pre-existing); `api/test/health-ready.test.js` failed once at file level and then passed (possibly flaky, no API change here); in dark mode the Needs attention tint reads more grey than red (the level text carries the meaning).

## Follow-ups

- freshness-decay: a time-decay score from `lastDoneAt` and the period, only if wanted.
- freshness-elsewhere: the room's score on the Room page and the home score on Today.
