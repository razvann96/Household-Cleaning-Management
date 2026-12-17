---
task: room-freshness-tiles
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: room-freshness-tiles

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Helper `web/src/freshness.js`"

- Commit: `58f9ad2` feat(rooms): score room freshness from due states and importance
- Changes: `web/src/freshness.js` (new, 30 lines): `scoreOfDue`, `levelOf`, `freshnessOf` as the plan's snippet, plus a header comment
- Decisions: none
- Tests: T1 (`scoreOfDue` 1 / 0.5 / 0, null and undefined → null), T2 (overdue imp 3 + upcoming imp 1 → 25 %; overdue without importance + upcoming imp 1 → 33 %), T3 (all `due: null` and `[]` → null), T4 (`levelOf` 80, 79, 50, 49; overdue + two upcoming → `{ percent: 67, level: "okay" }`)
- Review focus: `Object.hasOwn(DUE_SCORES, due ?? "")`: unknown or prototype keys stay unscored; the level is taken from the rounded %
- Deviation from the plan: none

## Increment 2: plan steps "2. Tint classes", "3. Messages", "4. HomeFreshness.vue", "5. RoomsView.vue"

- Commit: `89e50bf` feat(rooms): show room and home freshness on the Rooms page
- Changes:
  - `web/src/styles/utilities.css`: `.fresh-tint` (`color-mix` 12 % over `surface`, `--v-card-subtitle-opacity: 1`) and `.fresh-fresh` / `-okay` / `-attention`
  - `web/src/i18n/locales/rooms/en.json`, `ro.json`: `rooms.freshness.{score, none, levels.*, home, attention}`; Romanian `attention` in 4 forms with "de"
  - `web/src/components/HomeFreshness.vue` (new, 35 lines): `v-sheet` section, `h2` title, score line, attention count
  - `web/src/views/RoomsView.vue`: `freshness` computed (same guard as `needs`), `scoreText`, `freshClass`; card `:class` array (`need-*` kept); `room-freshness` line; the `v-row` wrapped in `<template v-else>` with `HomeFreshness` before it
- Decisions: a small `freshClass(roomId)` helper returns the two tint classes (or none), to keep the card's `:class` array readable. The messages were inserted by hand after `card`, so the existing JSON formatting is unchanged
- Tests: T5 (room a "25 % · Needs attention", `fresh-tint` + `fresh-attention`; room b "No scheduled chores", no tint), T6 (home sheet: "Whole home", "67 % · Okay", "1 room needs attention"; still 2 links), T7 (chores 500: 2 cards, no `room-freshness`, `home-freshness` or `.fresh-tint`), T8 (Romanian `attention` 1 and 20, added to the existing zero/3-form test), T9 (`describe.each(CHOICES)`: `on-surface` at high emphasis over each 12 % status tint ≥ 4.5:1)
- Review focus: the wrap in `<template v-else>` re-indents the card markup (most of the 110-line diff in `RoomsView.vue` is indentation; `git diff -w` shows the real change); `freshness.home` over `chores.chores`, which includes chores whose room is not in `rooms.rooms` (none in practice: rooms and chores come from the same household)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 491 passed, 0 failed (62 files) |
| test: `npm --prefix api test` | not run: no API change in this task |
| lint: `npm --prefix web run lint` | no problems; API unchanged |
| build: `npm --prefix web run build` | succeeds |
| e2e: `npm --prefix web run test:e2e` | 1 passed |

Size: `git diff --stat main...HEAD` on production code: 191 insertions + 26 deletions in 6 files (code 169 + 26 in 4 files, messages 22); no new dependency.

Not done in development: the manual CSS check of the plan (TEST-8; jsdom applies no CSS), handed to task-testing. Checked in the installed Vuetify instead: `.v-card--variant-elevated` and `.v-sheet` set `background` in the layered CSS, and `.v-card-subtitle` reads `--v-card-subtitle-opacity`, so the unlayered tint and opacity take effect.

For `docs/KNOWN_ISSUES.md` (plan risk): untinted room cards keep the medium-emphasis subtitle at about 4.3:1 in light; pre-existing, not changed here.

## Notes for testing

- Start the emulators, API and web app (`AGENTS.md`, start); sign in, create a household with rooms and chores in several due states (overdue, today, upcoming) and importances; leave one room with only unscheduled chores.
- Rooms page: each scored card shows "N % · Fresh / Okay / Needs attention" and a light green / amber / red tint; the unscheduled room reads "No scheduled chores" without a tint; the "Whole home" sheet above the cards shows the home % and the count of rooms needing attention.
- Manual check from the plan: Teal, Sage and Lavender, light and dark (Settings → Appearance): tint matches the level text, the subtitle is fully opaque on tinted cards, the hover overlay still shows, the home sheet sits above the cards.
- Romanian: "Toată casa", "Necesită atenție", "20 de camere necesită atenție".
