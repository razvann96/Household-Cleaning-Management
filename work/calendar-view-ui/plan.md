---
task: calendar-view-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Calendar page (day, week and month views)

## Summary

A new `/calendar` page shows the household's calendar (`GET .../calendar?from&to`, calendar-view) in Vuetify's `VCalendar` (month, week, day). A pure helper computes the visible range, clamps it to the API window, steps the period, filters "Mine" and turns the answer into all-day events; a small store loads the answer and drops stale ones; the page holds the view, the focused day and Mine. The sidebar and Today link to it. No API change, no new dependency.

## Context

- `api/src/routes/households.js` (calendar route): answers `{ from, to, timezone, today, due: [{ day, id, title, room, assignee, minutes, importance, overdue? }], done: [{ id, chore: { id, title }, room: { id, name }, by: { uid, name }, status, doneAt, minutes, day }] }`; 400 when `to > from + 41`, `from < today − 365` or `to > today + 730` (D139).
- Installed Vuetify 4.3.6 `VCalendar` (source read): `type` month/week/day; the month grid (`VCalendarWeekly`) shows whole weeks from the week of the 1st to the week of the last day (4–6 weeks), but its `change` event gives only the 1st and the last day, and it fires on every mount; week/day (`VCalendarDaily`) draw non-timed events in the header row and the hourly body only for `interval-count` > 0; `first-day-of-week` prop, else the date locale's first day; `now` accepts a day key; `click:event`, `click:more`, `click:date` handlers get `(nativeEvent, data)`; slot `event` gets `{ event }`; "+N more" only in the month `day` cells, text `$vuetify.calendar.moreEvents` (exists in `ro` and `en`).
- `web/src/stores/history.js`: the store pattern to follow (state, `errorStatus`, generation counter, `currentId` from the household store).
- `web/src/views/HistoryView.vue`: `BasePage`, `BaseState` loading / error with `reasonOfStatus` and Retry / empty.
- `web/src/days.js` (`addDays`), `web/src/awayPeriod.js` (`toDayKey(date)`, local getters, D99), `web/src/icons.js` (`UI_ICONS.done`, `DUE_ICONS.overdue`).
- `web/src/components/AppNavigation.vue`: one `items` array for sidebar and bottom navigation; `App.spec.js` asserts five links and their order in both.
- `web/src/views/TodayView.vue`: 190 lines (VUE-1 limit ~200); the loaded branch has the tonal "Check off a room" button.
- i18n: one top-level key per `locales/<feature>/<locale>.json`, shallow-merged; Vuetify texts and date locale follow vue-i18n (D180).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/calendarView.js` | create | pure helper (JS-8): first weekday, visible range, window clamp, period step, title, Mine filter, events |
| 2 | `web/src/stores/calendar.js` | create | `useCalendarStore`: `answer`, `state`, `errorStatus`, `load(from, to)` dropping stale answers |
| 3 | `web/src/views/CalendarView.vue` | create | the page: states, `VCalendar`, the view state |
| 4 | `web/src/components/CalendarToolbar.vue` | create | Prev / Today / Next, period title, view toggle, Mine (split now, VUE-1) |
| 5 | `web/src/router/index.js` | modify | route `/calendar` (`calendar`), lazy, `requiresAuth` (VUE-4) |
| 6 | `web/src/components/AppNavigation.vue` | modify | Calendar item, `desktopOnly`, left out of the bottom navigation |
| 7 | `web/src/views/TodayView.vue` | modify | Calendar button in the loaded branch |
| 8–9 | `web/src/i18n/locales/calendar/{ro,en}.json` | create | `calendar.*` texts (title, views, Prev/Today/Next labels, day button label, Mine, states, Today's button) |

The navigation item uses `calendar.title` ("Calendar" in both languages) as its label, so the `nav` locale files stay unchanged (two files fewer).

Tests: `web/src/__tests__/calendarView.spec.js`, `web/src/stores/__tests__/calendar.spec.js`, `web/src/views/__tests__/CalendarView.spec.js` (new); `web/src/__tests__/App.spec.js`, `web/src/views/__tests__/TodayView.spec.js` (modified).

## Steps

### Step 1. Pure helper `calendarView.js`

Day keys only (`YYYY-MM-DD`), weekday from `new Date(\`${day}T00:00:00Z\`).getUTCDay()`, no local zone (D99). Exports:

- `VIEWS = ["month", "week", "day"]`; `FIRST_WEEKDAY = { ro: 1, en: 0 }` and `firstWeekdayOf(locale)` (ro, also the fallback, Monday; en Sunday, as `en-US` in Vuetify's date adapter). The page passes it to `VCalendar` as `first-day-of-week`, so the grid and the requested range use the same first day by construction (R9).
- `rangeOf(view, focus, firstWeekday)` → `{ from, to }`: day → the day; week → `startOfWeek(focus)` … +6; month → `startOfWeek(1st)` … `startOfWeek(last day) + 6`, i.e. exactly the grid's days (≤ 42).
- `windowOf(today)` → `{ min: addDays(today, -364), max: addDays(today, 729) }` and `clampRange(range, window)`.
- `stepFocus(view, focus, step)` (step ±1): day ±1, week ±7, month → the 1st of the adjacent month.
- `titleOf(view, range, focus, locale)`: one `Intl.DateTimeFormat(locale, { timeZone: "UTC", … })` per view: month `{ month: "long", year: "numeric" }` of the focus; week `formatRange` of `from`, `to` with `{ day: "numeric", month: "short", year: "numeric" }`; day `{ weekday: "long", day: "numeric", month: "long", year: "numeric" }`.
- `mineOnly(answer, uid)` → `{ due, done }`: due with `assignee === uid || assignee === null`; done with `by?.uid === uid` (R6).
- `eventsOf({ due, done })` → `[{ id, name, start: day, kind, color, roomId }]`, due first then done, `timed` absent (all-day):

```javascript
// Colours are theme roles only (D173): due primary, overdue error, done success, skipped muted (R4).
const COLORS = { due: "primary", overdue: "error", done: "success", partial: "success", skipped: "surface-variant", postponed: "surface-variant" };

export function eventsOf({ due, done }) {
  const dueEvents = due.map((entry) => {
    const kind = entry.overdue ? "overdue" : "due";
    return { id: `due-${entry.id}-${entry.day}`, name: entry.title, start: entry.day, kind, color: COLORS[kind], roomId: entry.room.id };
  });
  const doneEvents = done.map((completion) => ({
    id: `done-${completion.id}`, name: completion.chore.title, start: completion.day,
    kind: completion.status, color: COLORS[completion.status] ?? COLORS.skipped, roomId: completion.room.id,
  }));
  return [...dueEvents, ...doneEvents];
}
```

The window keeps one day inside D139 on both sides (−364, +729): before the first answer the page uses the browser's day, which can differ from the household's day (D29) by one, and the margin means a request never gets a 400 for that (R3).

### Step 2. Store `stores/calendar.js`

Setup store as `history.js` (VUE-2, VUE-3): `answer` (`null` until loaded), `state` (`idle`/`loading`/`loaded`/`error`), `errorStatus`. Only the answer lives here; the view, focus and Mine stay in the page (R6: off on each visit).

```javascript
let generation = 0; // an answer to an older load() is dropped (R7)
async function load(from, to) {
  const householdId = useHouseholdStore().currentId;
  if (!householdId) return fail(null);
  const current = ++generation;
  state.value = "loading";
  try {
    const answerOf = await get(`/households/${householdId}/calendar?from=${from}&to=${to}`);
    if (current !== generation) return;
    answer.value = answerOf;
    errorStatus.value = null;
    state.value = "loaded";
  } catch (error) {
    if (current === generation) fail(error instanceof ApiError ? error.status : null);
  }
}
```

### Step 3. Page `CalendarView.vue`

Script (`<script setup>`, VUE-1):

- `mobile` from `useDisplay()`; `view = ref(mobile.value ? "week" : "month")` (R2); `focus = ref(toDayKey(new Date()))`; `mine = ref(false)`.
- `today = computed(() => calendar.answer?.today ?? browserToday)`; `firstWeekday = computed(() => firstWeekdayOf(locale.value))`.
- `range = computed(() => clampRange(rangeOf(view, focus, firstWeekday), windowOf(today)))`; `atStart = rangeOf(...).from <= window.min`, `atEnd = rangeOf(...).to >= window.max` (Prev / Next disabled, R3).
- Loads come from one watch, never from `VCalendar`'s `change` (it fires on every mount): `watch(() => \`${range.value.from}/${range.value.to}\`, () => calendar.load(range.value.from, range.value.to), { immediate: true })`. A view switch keeps `focus`, a language switch moves the range and reloads (R3, R9). Retry calls the same load.
- `events = computed(() => answer ? eventsOf(mine ? mineOnly(answer, auth.user.uid) : answer) : [])` (no request on Mine, R6).
- `openDay(day)`: `focus = day; view = "day"` (R5).

Template, in `BasePage` titled `t("calendar.title")`:

1. `CalendarToolbar` (props `view`, `title`, `atStart`, `atEnd`, `mine`; emits `prev`, `today`, `next`, `update:view`, `update:mine`), outside the state branches so an empty or failed period is never a dead end: Prev / Today / Next `v-btn`s (icon buttons with `aria-label`, `min-height="44"`, `data-testid="calendar-prev|today|next"`, `:disabled="atStart|atEnd"`), the period title `h2` (`titleOf`), a mandatory `v-btn-toggle` for `VIEWS` (`calendar.views.*`), a `v-switch` Mine (`data-testid="calendar-mine"`, `hide-details`). Flex-wrap, so it fits 360 px (VUE-6).
2. `BaseState loading` while `idle`/`loading`; error: `BaseState error` with `reasonOfStatus(errorStatus)` and Retry (`data-testid="calendar-retry"`); loaded with `events.length === 0`: `BaseState empty` (`calendar.empty`) above the calendar.
3. `v-calendar` when loaded: `:type="view"`, `v-model="focus"` (a day-key string, so Vuetify emits strings), `:events`, `:first-day-of-week`, `:now="today"` (today highlighted in the household's day, D29), `interval-count="0"` as a static string, not bound (R2: Vuetify reads `parseInt(String(props.intervalCount || 24))` in `calendarWithIntervals.js`, so a bound number 0 falls back to 24 hourly rows, while `"0"` is truthy and parses to 0), `:event-height="view === 'month' ? 24 : 44"`, `@click:more="(e, day) => openDay(day.date)"`. Slot `#day-label="day"` (month view): Vuetify's own day button is a 40 px `VIconBtn`, so the page renders `<v-btn icon variant="text" size="44" :active="day.present" :aria-label="t('calendar.openDay', { day: day.date })" :data-testid="'calendar-day-' + day.date" @click="openDay(day.date)">{{ day.day }}</v-btn>` (44 px, VUE-6; R5). Slot `#event="{ event }"`: a `RouterLink` to `{ name: "room", params: { roomId: event.roomId } }` with `data-kind="<kind>"`, the check icon (`UI_ICONS.done`) for done/partial, the overdue icon for overdue (meaning not by colour alone), then the name (R4, R5). A link, not `click:event`, so an entry is reachable by keyboard.

The toolbar is its own component from the start (decided now, not at the end of development), so the page stays well under ~200 lines (VUE-1).

### Step 4. Route, navigation, Today

- Router: `{ path: "/calendar", name: "calendar", component: () => import("../views/CalendarView.vue"), meta: { requiresAuth: true } }` after `chores`.
- `AppNavigation.vue`: an item `{ to: "/calendar", label: "calendar.title", icon: svgIcon("M4 5h16v15H4zM4 10h16M8 3v4M16 3v4"), desktopOnly: true }` after Chores; the bottom navigation iterates `items.filter((item) => !item.desktopOnly)` (scope: five items on phones).
- `TodayView.vue`: in the loaded branch, after "Check off a room", `<v-btn variant="tonal" min-height="44" class="mb-4 ml-2" :to="{ name: 'calendar' }" data-testid="calendar-open">{{ t("calendar.open") }}</v-btn>` (~8 lines; the page stays at about 198 lines).

### Step 5. Texts

`calendar/{ro,en}.json`: `title` ("Calendar" in both, also the navigation label), `open`, `views.{month,week,day}`, `prev`, `next`, `today`, `openDay` (`{day}`), `mine`, `empty`, `error`, `retry`. Vuetify's own "+N more" and weekday names come from `$vuetify` (D180).

## Interfaces and data

- Screen `/calendar` (name `calendar`, signed in, with a household): toolbar Prev / Today / Next, period title, Month / Week / Day, Mine; entries link to `/rooms/:roomId`; a day number or "+N more" opens the day view.
- Calls `GET /api/households/:householdId/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` (unchanged).
- No data model, configuration or dependency change.
- Decisions for `docs/ARCHITECTURE.md` (task-doc-updates): the page computes the grid range itself and loads from one watch (not `VCalendar`'s `change`); the client window stays one day inside D139; the first weekday is an explicit map passed to `VCalendar`; entries are `RouterLink`s in the `event` slot.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `calendarView.spec.js` | `rangeOf`: December 2026 month grid with Monday first (`2026-11-30`…`2027-01-03`) and Sunday first; a week; a day | R1, R9 | new |
| T2 | `calendarView.spec.js` | `stepFocus` month/week/day; `clampRange` and the window ends at today −364 / +729 | R3 | new |
| T3 | `calendarView.spec.js` | `eventsOf`: due, overdue, done, partial, skipped → kind and colour role | R4 | new |
| T4 | `calendarView.spec.js` | `mineOnly`: a pool chore and mine stay, another member's chore and completion go | R6 | new |
| T5 | `stores/__tests__/calendar.spec.js` | `load` requests the encoded range; an older answer arriving last is dropped; a failure gives `error` with the status | R1, R7 | new |
| T6 | `CalendarView.spec.js` | desktop (1280 px): month view, requests the grid's first and last day, entries in their `data-date` cells | R1, R2 | new |
| T7 | `CalendarView.spec.js` | phone (360 px): week view and the week's range; an entry renders in the week view and no `.v-calendar-daily__interval` element exists (no hourly grid) | R2 | new |
| T8 | `CalendarView.spec.js` | Next requests the next month's grid; with today near the window end, Next is disabled | R3 | new |
| T9 | `CalendarView.spec.js` | entries carry `data-kind` and the done one its check icon | R4 | new |
| T10 | `CalendarView.spec.js` | an entry links to `/rooms/R`; a click on `calendar-day-<date>` shows the day view of that day | R5 | new |
| T11 | `CalendarView.spec.js` | Mine on hides another member's chore, keeps the pool chore and my completion, no new `get` call | R6 | new |
| T12 | `CalendarView.spec.js` | a failed load shows the error and Retry; a successful Retry shows the entries | R7 | new |
| T13 | `CalendarView.spec.js` | mounted with `createAppVuetify(i18n)` and the app's i18n instance (D180; weekday names come from VCalendar's own locale): in English the title is "December 2026" and the header weekday starts with Sunday; in Romanian "decembrie 2026" and Monday | R9 | new |
| T14 | `App.spec.js` | sidebar: six links with Calendar after Chores (RO and EN label lists, "Calendar" in both); bottom navigation: still five | R8 | existing, updated |
| T15 | `TodayView.spec.js` | the loaded page has a Calendar link to `/calendar` | R8 | existing, updated |

jsdom has no layout: tests assert presence and `data-date`/`data-kind`, not visibility (`updateEventVisibility` toggles `display`), and use `vi.useFakeTimers({ toFake: ["Date"] })` for a fixed today. Other existing specs run unchanged.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (nothing reported); `npm --prefix web run build` (succeeds). Manual (task-testing): emulators plus `start`, open `/calendar` at 360 px and 1280 px in RO and EN.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

Decision on month entries (C2): they are 24 px high, below VUE-6's 44 px touch target. This is accepted, not deferred: a month cell is too small for several 44 px entries, and every month entry has a 44 px path to it (the page's own 44 px day button, Step 3, opens the day view, where entries are 44 px; "+N more" does the same). No placeholder or `tech-debt.md` entry; task-doc-updates lists it in `docs/KNOWN_ISSUES.md` as a low-severity limitation of calendar-view-ui.

## Size

- Production code: about 310 changed lines (helper ~100, store ~45, page ~110, toolbar ~55, router 6, navigation ~10, Today ~8) plus ~40 lines of locale JSON, in 9 files; new runtime dependencies: none
- Increment budget: fits, at its edge in lines

## Risks

- `VCalendar` is a port of Vuetify 2 and may render oddly with zero intervals or in jsdom: T6–T10 mount the real component; if the week/day header misbehaves, fall back to `type="custom-weekly"` with one week / one day range (same events, no hourly code), recorded in `dev-log.md`.
- The `day-label` slot replaces Vuetify's day button: if it breaks the month cell layout, keep Vuetify's button with `@click:date` and record the 40 px target in the same known issue.
- `surface-variant` contrast for muted entries is not in the D173 contrast test: checked by eye in both themes during task-testing.
- Browser day ≠ household day near midnight: the one-day margin (Step 1) avoids a 400; the highlight and the window switch to the answer's `today` once it arrives.

## Changes since the previous version

| Critique item | Change |
| --- | --- |
| C1 | Step 3: `interval-count="0"` as a static string (the bound number 0 falls back to 24); T7 also checks an entry renders in the week view and no `.v-calendar-daily__interval` exists |
| C2 | Decided: 24 px month entries accepted under VUE-6 and listed in `docs/KNOWN_ISSUES.md` by task-doc-updates; Vuetify's day button is 40 px (`VIconBtn` default), so the page renders its own 44 px day button in the `day-label` slot |
| Suggestion T13 | mounted with `createAppVuetify(i18n)` |
| Suggestion size | toolbar split decided now (`CalendarToolbar.vue`); the navigation reuses `calendar.title`, so the `nav` locale files are not touched: 9 files |
