---
task: chores-list-filters
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-list-filters

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `choreFilters.js`"

- Commit: `b016ed9` feat(chores-list-filters): add pure chore filter module
- Changes: `web/src/choreFilters.js`: `DUE_STATES`, `POOL`, `parseFilters`, `withFilters`, `filterChores`, `roomOptions`; `web/src/__tests__/choreFilters.spec.js`: unit tests
- Decisions: `roomOptions` keeps the first name seen for a room ID (all copies of one room carry the same name) and compares a missing name as `""`
- Tests: T1 (room, pool vs uid, due OR with `none`, AND of all three, no filter = all, input unchanged); T2 (`due=bogus` → `[]`, repeated/unordered due → canonical, array → first, empty `assignee` → `null`, unknown room kept; `withFilters` keeps `sort`, omits empty filters, canonical `due`); T3 (distinct rooms, orphan skipped, `ro` order)
- Review focus: `text()` accepts only a non-empty string (an array's first value), so `?room` with no value gives `null`, not `""`
- Deviation from the plan: `hasFilters` not written: no caller needs it (the empty branch is reached only with a filter, plan step 3); impact: one export less, no behavior change

## Increment 2: plan steps "2. `ChoreFilters.vue`" and "4. Texts"

- Commit: `d4a8d82` feat(chores-list-filters): add chore filter bar with room, assignee and due filters
- Changes: `web/src/components/ChoreFilters.vue`: two clearable selects and the due chip group, `defineModel` with a new object per change; `web/src/i18n/locales/pages/en.json`, `ro.json`: `pages.chores.filter.*` (7 keys each)
- Decisions: one `change(key, value)` helper for the three controls; the selects and the chip group are two root `div`s (a fragment) so the group's caption sits on its own row as in `ChoreSortBuilder`; the component declares only `modelValue`, so no attribute falls through
- Tests: none in this commit; the component is tested through the page in increment 3 (T4–T7), the texts by T8 (existing parity test, passes)
- Review focus: `role="button"` and `:aria-pressed` on each `v-chip` (C1); `:value="state"` explicit; the chip group bound one-way
- Deviation from the plan: step 4 (texts) committed with step 2, so no commit references keys that do not exist yet; impact: one commit less

## Increment 3: plan step "3. `ChoresView.vue`"

- Commit: `be800f2` feat(chores-list-filters): filter the all chores page from the url
- Changes: `web/src/views/ChoresView.vue`: `filters` from `route.query`, `shown` = sort of filter, `setFilters` with `router.replace`, filter bar under the sort builder, filtered-empty state with Clear filters; `web/src/views/__tests__/ChoresView.spec.js`: fixtures gain `assignee`, household `members` and the auth user `u1`, a `select` helper, a `settle` helper, four tests
- Decisions: the list `ul` gets `v-else` so the empty state replaces it; `sorted` renamed `shown` (it is filtered too)
- Tests: T4 (URL `?sort=-minutes&room=b&due=upcoming` → `b, c`, room select shows Bathroom, the chip pressed); T5 (Overdue chip `role="button"`, `aria-pressed="false"`, click → list and query, assignee select emits `pool` → list and query, `aria-pressed="true"`, `replace` twice, `push` never); T6 (assignee titles `Shared pool`, `Ana (you)`, `Bob`; room titles by name); T7 (`?sort=room&due=bogus&room=gone`: no chip pressed, "No longer available", empty state; Clear filters → all chores, query `{ sort: "room" }`); T9 the existing five page tests unchanged and passing
- Review focus: T5 adds a fourth chore `d` (Kitchen, overdue, pool) so the assignee filter narrows a non-empty overdue list; the existing `setCriteria` still spreads `route.query`, so a sort change keeps the filters
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 257 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 459 passed, 0 failed (60 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | success |

Size: 247 added and 5 removed production lines in 5 files; no new dependency.

## Notes for testing

- Start the emulators, `npm --prefix api run dev` and `npm --prefix web run dev`; sign in, open `/chores` with chores in at least two rooms, some assigned and some in the shared pool, and one not scheduled.
- The manual check of the plan (360 px, 44 px targets for the chips and the clear icons, RO and EN, reload, Back) needs a real browser: jsdom has no layout.
- Filter options come only from the loaded chores: a room without chores is not offered.
