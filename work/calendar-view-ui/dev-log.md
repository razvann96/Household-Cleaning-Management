---
task: calendar-view-ui
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: calendar-view-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Pure helper `calendarView.js`"

- Commit: `459744c` feat(calendar-view-ui): add the calendar range, window and event helpers
- Changes: `web/src/calendarView.js`: `VIEWS`, `FIRST_WEEKDAY`/`firstWeekdayOf`, `rangeOf`, `windowOf`, `clampRange`, `stepFocus`, `titleOf`, `mineOnly`, `eventsOf`, all on UTC day keys
- Decisions: the month step builds the adjacent 1st with `Date.UTC(year, month - 1 + step, 1)`, so 31 January → 1 December of the year before
- Tests: T1 (month grid with Monday and Sunday first, week, day), T2 (`stepFocus` per view, window ends −364 / +729, clamp at both ends), T3 (kind and colour role per entry, all-day event), T4 (`mineOnly`: mine, pool, another member's chore and completion)
- Review focus: `rangeOf` for months that start on the first weekday (no leading week) and `windowOf` across the 2028 leap day (T2 checks `2028-12-09`)
- Deviation from the plan: none

## Increment 2: plan step "2. Store `stores/calendar.js`"

- Commit: `17a02b0` feat(calendar-view-ui): add the calendar store
- Changes: `web/src/stores/calendar.js`: `answer`, `state`, `errorStatus`, `load(from, to)` with the generation counter
- Decisions: `from` and `to` go through `encodeURIComponent` (day keys need none, but the query stays safe if a caller passes something else)
- Tests: T5 (the request path and the answer; an older answer arriving last is dropped; a 400 gives `error` with the status)
- Review focus: the generation check in both the success and the failure path
- Deviation from the plan: none

## Increment 3: plan step "3. Page `CalendarView.vue`" (with step 5, the texts)

- Commit: `9b573f6` feat(calendar-view-ui): add the calendar page with month, week and day views
- Changes: `web/src/views/CalendarView.vue`: view state, one load watch, states, `v-calendar` with the `day-label` and `event` slots; `web/src/components/CalendarToolbar.vue`: Prev / Today / Next, title, view toggle, Mine; `web/src/i18n/locales/calendar/{ro,en}.json`: `calendar.*`
- Decisions: the toolbar uses `defineModel("view")` and `defineModel("mine")` (same props and `update:*` events as planned, less code); Prev / Next use Vuetify's `$prev` / `$next` icon aliases (no new icon in `icons.js`) and Today is a text button; the title of a week uses the unclamped visible range, so a clamped week still reads as a whole week; `openDay` clamps the day to the window, because a clamped month still draws whole first and last weeks and a day outside the window would request `from > to` (a 400); the computed window is named `limits`, not `window`, so it does not shadow the global
- Tests: T6 (desktop: month view, grid range, entries in their `data-date` cells), T7 (phone: week view and range, an entry drawn, no `.v-calendar-daily__interval`), T8 (Next requests the next month's grid; with the household's today two years back the range is clamped to today + 729 and Next is disabled), T9 (`data-kind` per entry, check icon on the done one), T10 (entry `href` `/rooms/k`; a day button opens the day view and requests that day), T11 (Mine keeps the pool chore and my completion, no new `get`), T12 (500 shows the alert; Retry loads the entries), T13 (EN: "December 2026", Sunday first, `from=2026-11-29`; RO: "decembrie 2026", Monday first, `from=2026-11-30`; mounted with `createAppVuetify(i18n)`)
- Review focus: `interval-count="0"` must stay a static string (T7 fails with `:interval-count="0"`); the load watch keyed on `from/to` (a language switch reloads, a view switch that keeps the range does not); `openDay` clamping; `auth.user?.uid` in Mine
- Deviation from the plan: (1) step 5's locale files are in this commit, because the page's tests read the texts; one extra key, `calendar.views.label`, names the view toggle for screen readers. Impact: none on scope. (2) T8's window-end case mounts a second page with the household's today at `2024-12-20` instead of stepping Next 24 times. Impact: none. (3) The `openDay` clamp is new (see Decisions). Impact: 4 lines

## Increment 4: plan step "4. Route, navigation, Today"

- Commit: `f0e11aa` feat(calendar-view-ui): link the calendar from the sidebar and Today
- Changes: `web/src/router/index.js`: `/calendar` (`calendar`), lazy, `requiresAuth`; `web/src/components/AppNavigation.vue`: Calendar item after Chores with `desktopOnly`, the bottom navigation iterates `phoneItems`; `web/src/views/TodayView.vue`: tonal Calendar button after "Check off a room"
- Decisions: none
- Tests: T14 (`App.spec.js`: sidebar has six links, label lists in RO and EN, including the guard-language test, gain Calendar after Chores; the phone test still expects five bottom links), T15 (`TodayView.spec.js`: a `calendar-open` link to `/calendar` with the RO text)
- Review focus: `TodayView.vue` is at 199 lines, right at VUE-1's ~200
- Deviation from the plan: none. Budget: with this step the task is over the line budget, accepted by the user (see Budget)

## Increment 5: fix "focused day outside the window" (found before review)

- Commit: `0641c18` fix(calendar-view-ui): keep the focused day inside the calendar window
- Changes: `web/src/views/CalendarView.vue`: `moveTo(day)` clamps every focus change to the window (Prev, Next, Today, `openDay`, VCalendar's model update through `:model-value` / `@update:model-value`); replaces the clamp increment 3 put inside `openDay`; `web/src/views/__tests__/CalendarView.spec.js`: one regression test
- Decisions: clamp at one choke point instead of in `clampRange`, which would need to guess a range for a focus it never shows
- Tests: new "keeps the focused day inside the window…": 12 × month Prev from December 2026 (focus would be 2025-12-01, before the window's 2025-12-12), then Week requests `2025-12-12…2025-12-14`, not `from > to`
- Review focus: every write to `focus` goes through `moveTo`; VCalendar's own week-header day button writes through `@update:model-value`
- Deviation from the plan: the plan did not cover a focus outside the window (month Prev lands on the 1st, week Prev / Next step past the edge). What: clamp the focus. Why: otherwise a view switch requests `from > to` and gets a 400. Impact: about 6 production lines, no scope change

## Budget

Production code: 443 added lines, 1 removed, in 7 code files plus the 2 locale files (raw `git diff --numstat`, tests and JSON excluded); about 380 without blank lines and comments. That is over the plan's ~310 and AGENTS.md's "about 300", mostly because Prettier puts one template attribute per line. The user accepted the overrun on 2026-12-11 with the full scope kept (no split). No new dependency.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 237 passed, 0 failed; web 359 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds |

## Notes for testing

- Start the emulators and both dev servers (`start` in `AGENTS.md`), sign in, open `/calendar` from the sidebar (desktop) or the Calendar button on Today (phone: no bottom-navigation item, by design).
- Check at 360 px (week view by default, toolbar wraps) and 1280 px (month view), in RO (Monday first) and EN (Sunday first).
- Month entries are 24 px high (accepted under VUE-6, plan C2); the 44 px day button and "+N more" open the day view.
- In the week view, Vuetify's own header day button is a 40 px `VIconBtn` (below VUE-6's 44 px), and it only moves the focus (it does not open the day view). Plan C2 named only the month button; not changed here, to stay within the already exceeded budget. For the review and for `docs/KNOWN_ISSUES.md` next to the 24 px month entries.
- Check `surface-variant` (skipped / postponed) entries by eye in both themes (plan Risks).
- jsdom has no layout: "+N more" visibility and the week header layout were not checked by the unit tests.
