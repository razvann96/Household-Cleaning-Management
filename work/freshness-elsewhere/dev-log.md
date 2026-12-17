---
task: freshness-elsewhere
artifact: dev-log
plan_version: 1
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: freshness-elsewhere

Production code: 121 changed lines (round 1) in 9 files (`git diff --numstat main`, tests excluded); no new dependency.

## Increment 1: plan step "1. API helper"

- Commit: `e86049b` feat(plan): port the freshness score to the API
- Changes: `api/src/freshness.js`: new, the web helper's `scoreOfDue`, `levelOf`, `freshnessOf` with the same weights, rounding and thresholds, and a header pointing at the web copy and D223; `web/src/freshness.js`: one header line pointing back at the API copy
- Decisions: the API copy keeps the web code line for line (only the requirement IDs in the comments are dropped), so a diff of the two files shows any drift
- Tests: T1 (`api/test/freshness.test.js`): the web spec's cases, 25 % attention, missing importance → 33 %, the 80/50 splits and 67 % okay; T2: only unscheduled chores, or none, give `null`
- Review focus: the two helpers must be identical in logic
- Deviation from the plan: `web/src/freshness.js` gets a header note (critique suggestion 1), a 9th file; one line

## Increment 2: plan step "2. The plan response"

- Commit: `1fc01be` feat(plan): return the home's freshness with the today plan
- Changes: `api/src/todayPlan.js`: the `buildPlan` result is spread into an object with `freshness: freshnessOf(dated)`, so the normal and away plans both carry it
- Decisions: none
- Tests: T3 (`plan-api.test.js`): the shared seed scores `{ 40, attention }` (counts `upcoming` and `other-member`, outside the caller's plan), and the caller's own household `plan-api-quarter` (overdue importance 3 + upcoming importance 1) scores `{ 25, attention }`; T4: household `plan-api-unscheduled` gives `freshness: null`; T5 (`plan-away-api.test.js`): the away plan has `{ 50, okay }`
- Review focus: `dated` is every household chore, not the plan's; `buildPlan` and `plan.test.js` are unchanged
- Deviation from the plan: T3's 40 % assertion is in the new freshness test, not in the first test as the plan says; same check, one concern per test. T3 and T4 kept their extra households (critique suggestion 2 not taken) so the scope's 25 % and `null` criteria are checked over HTTP; `getPlan` takes an optional household and `PATH` became `pathOf(household)`

## Increment 3: plan steps "3. FreshnessLine.vue", "4. Today" and "6. Messages and store comment"

- Commit: `b3a1fc4` feat(today): show the home's freshness on Today, linking to Rooms
- Changes: `web/src/components/FreshnessLine.vue`: new, a flat bordered `v-card` with the `fresh-tint fresh-<level>` classes when scored; with `home`, a link to `rooms` with `min-height` 44 and the "Home: …" text; without a score "No scheduled chores"; `TodayView.vue`: import and the `FreshnessLine v-if="plan.plan.freshness" home` tag after `plan-message`, before `TodayAway`; `rooms/en.json`, `rooms/ro.json`: `rooms.freshness.homeLine` ("Home: {score}", "Casa: {score}"); `stores/plan.js`: shape comment
- Decisions: steps 3, 4 and 6 share one commit, because the component is unused and `homeLine` is missing without them; "Casa" kept (critique suggestion 3)
- Tests: T6 (`TodayView.spec.js`): on a plan with chores, an empty plan and an away plan, the line reads "Casa: 72 % · În regulă", has `fresh-tint` and `fresh-okay` and an href `/rooms`; T7: `freshness: null` and a load error show no line; T8: 50 % before Done, 75 % after the refresh GET, same mount; T9: the English test reads "Home: 72 % · Okay"
- Review focus: the `v-if` chain `TodayAway` / `BaseState v-else-if` / `template v-else` is intact; `min-height` and `to` are `undefined` without `home`
- Deviation from the plan: the plan says `TodayView.vue` stays "under TD-realtime-today-F2", but `docs/TECH_DEBT.md` marks that entry resolved (190 lines) and no open row covers the view's size. Why: the file had grown back to 215 lines since. Impact: the size is now recorded as TD-freshness-elsewhere-1, with `RoomView.vue`; no code change

## Increment 4: plan step "5. Room page"

- Commit: `57e7824` feat(rooms): show the room's freshness on its page
- Changes: `RoomView.vue`: imports and `<FreshnessLine :freshness="freshnessOf(chores.byRoom(room.id))" />` after the button row
- Decisions: none
- Tests: T10 (`RoomView.spec.js`): room `a` with an overdue importance 3 and an upcoming importance 1 chore reads "25 % · Needs attention" with `fresh-attention` and is not a link; a room whose only chore is unscheduled reads "No scheduled chores" without `fresh-tint`
- Review focus: the score is computed in the template from the store, so chore and room changes follow
- Deviation from the plan: none

## Increment 5: test seed tidy-up (no plan step)

- Commit: `9b7a306` test(plan): list the freshness households only in the caller's profile
- Changes: `api/test/plan-api.test.js`: the profile helper lists only `HOUSEHOLD` again; `CALLER`'s profile adds `QUARTER` and `UNSCHEDULED`, the households it belongs to
- Decisions: none
- Tests: T3 and T4 unchanged; API suite rerun
- Review focus: none
- Deviation from the plan: none

## Increment 6: test report round 1, F1 (the freshness line is not compact)

- Commit: `a06d21a` fix(today): drop the paragraph margin so the freshness line stays compact
- Changes: `web/src/components/FreshnessLine.vue`: `ma-0` on the `<p>`, so it loses the browser's 16 px top and bottom margin
- Decisions: the fix the report suggests; one class, in the shared component, so Today and the Room page both lose the gap
- Tests: none added: jsdom does not lay out, so a height check would not run there; T6 to T10 still pass. Retest E12 (about 48 px on Today) and the Room page
- Review focus: none
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 262 passed, 0 failed (round 1; not rerun in round 2, no API change) |
| test: `npm --prefix web run test:unit -- --run` | 495 passed, 0 failed (round 2) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems (round 2: web only) |
| build: `npm --prefix web run build` | succeeded (round 2) |

## Notes for testing

- Today: the line sits above the plan (and above the away card); it links to Rooms. Its score must equal the "Whole home" score on Rooms after a reload.
- Room page: the line sits under Rename and Delete; it is not a link.
- After Done or Undo on Today the line follows the refreshed plan; the digest ignores the new field.
