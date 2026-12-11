---
task: calendar-view-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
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
| 3 | `web/src/views/CalendarView.vue` | create | the page: toolbar, states, `VCalendar` |
| 4 | `web/src/router/index.js` | modify | route `/calendar` (`calendar`), lazy, `requiresAuth` (VUE-4) |
| 5 | `web/src/components/AppNavigation.vue` | modify | Calendar item, `desktopOnly`, left out of the bottom navigation |
| 6 | `web/src/views/TodayView.vue` | modify | Calendar button in the loaded branch |
| 7–8 | `web/src/i18n/locales/calendar/{ro,en}.json` | create | `calendar.*` texts (title, views, Prev/Today/Next labels, Mine, states, Today's button) |
| 9–10 | `web/src/i18n/locales/nav/{ro,en}.json` | modify | `nav.calendar` |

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

1. Toolbar, outside the state branches so an empty or failed period is never a dead end: Prev / Today / Next `v-btn`s (icon buttons with `aria-label`, `min-height="44"`, `data-testid="calendar-prev|today|next"`, `:disabled="atStart|atEnd"`), the period title `h2` (`titleOf`), a mandatory `v-btn-toggle` for `VIEWS` (`calendar.views.*`), a `v-switch` Mine (`data-testid="calendar-mine"`, `hide-details`). Flex-wrap, so it fits 360 px (VUE-6).
2. `BaseState loading` while `idle`/`loading`; error: `BaseState error` with `reasonOfStatus(errorStatus)` and Retry (`data-testid="calendar-retry"`); loaded with `events.length === 0`: `BaseState empty` (`calendar.empty`) above the calendar.
3. `v-calendar` when loaded: `:type="view"`, `v-model="focus"` (a day-key string, so Vuetify emits strings), `:events`, `:first-day-of-week`, `:now="today"` (today highlighted in the household's day, D29), `:interval-count="0"` (no hourly grid in week/day, R2), `:event-height="view === 'month' ? 24 : 44"`, `@click:date="(e, day) => openDay(day.date)"`, `@click:more="(e, day) => openDay(day.date)"`. Slot `#event="{ event }"`: a `RouterLink` to `{ name: "room", params: { roomId: event.roomId } }` with `data-kind="<kind>"`, the check icon (`UI_ICONS.done`) for done/partial, the overdue icon for overdue (meaning not by colour alone), then the name (R4, R5). A link, not `click:event`, so an entry is reachable by keyboard.

If the file passes ~200 lines, the toolbar moves to `components/CalendarToolbar.vue` (props `view`, `title`, `atStart`, `atEnd`, `mine`; emits) (VUE-1; one more file).

### Step 4. Route, navigation, Today

- Router: `{ path: "/calendar", name: "calendar", component: () => import("../views/CalendarView.vue"), meta: { requiresAuth: true } }` after `chores`.
- `AppNavigation.vue`: an item `{ to: "/calendar", label: "nav.calendar", icon: svgIcon("M4 5h16v15H4zM4 10h16M8 3v4M16 3v4"), desktopOnly: true }` after Chores; the bottom navigation iterates `items.filter((item) => !item.desktopOnly)` (scope: five items on phones).
- `TodayView.vue`: in the loaded branch, after "Check off a room", `<v-btn variant="tonal" min-height="44" class="mb-4 ml-2" :to="{ name: 'calendar' }" data-testid="calendar-open">{{ t("calendar.open") }}</v-btn>` (~8 lines; the page stays at about 198 lines).

### Step 5. Texts

`calendar/{ro,en}.json`: `title`, `open`, `views.{month,week,day}`, `prev`, `next`, `today`, `mine`, `empty`, `error`, `retry`. `nav.calendar`: "Calendar" in both. Vuetify's own "+N more" and weekday names come from `$vuetify` (D180).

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
| T7 | `CalendarView.spec.js` | phone (360 px): week view and the week's range | R2 | new |
| T8 | `CalendarView.spec.js` | Next requests the next month's grid; with today near the window end, Next is disabled | R3 | new |
| T9 | `CalendarView.spec.js` | entries carry `data-kind` and the done one its check icon | R4 | new |
| T10 | `CalendarView.spec.js` | an entry links to `/rooms/R`; a click on a day number shows the day view of that day | R5 | new |
| T11 | `CalendarView.spec.js` | Mine on hides another member's chore, keeps the pool chore and my completion, no new `get` call | R6 | new |
| T12 | `CalendarView.spec.js` | a failed load shows the error and Retry; a successful Retry shows the entries | R7 | new |
| T13 | `CalendarView.spec.js` | in English the title is "December 2026" and the header weekday starts with Sunday; in Romanian "decembrie 2026" and Monday | R9 | new |
| T14 | `App.spec.js` | sidebar: six links with Calendar after Chores (RO and EN label lists); bottom navigation: still five | R8 | existing, updated |
| T15 | `TodayView.spec.js` | the loaded page has a Calendar link to `/calendar` | R8 | existing, updated |

jsdom has no layout: tests assert presence and `data-date`/`data-kind`, not visibility (`updateEventVisibility` toggles `display`), and use `vi.useFakeTimers({ toFake: ["Date"] })` for a fixed today. Other existing specs run unchanged.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (nothing reported); `npm --prefix web run build` (succeeds). Manual (task-testing): emulators plus `start`, open `/calendar` at 360 px and 1280 px in RO and EN.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 300 changed lines (helper ~100, store ~45, page ~140, router 6, navigation ~8, Today ~8) plus ~40 lines of locale JSON, in 10 files; new runtime dependencies: none
- Increment budget: fits, at its edge; if the page needs the toolbar split, 11 files (still "about 10")

## Risks

- `VCalendar` is a port of Vuetify 2 and may render oddly with `interval-count="0"` or in jsdom: T6–T10 mount the real component; if the week/day header misbehaves, fall back to `type="custom-weekly"` with one week / one day range (same events, no hourly code), recorded in `dev-log.md`.
- Month entries are 24 px, below VUE-6's 44 px: the day number and "+N more" (44 px icon buttons) open the day view, where entries are 44 px; recorded in `tech-debt.md` if task-code-review asks.
- `surface-variant` contrast for muted entries is not in the D173 contrast test: checked by eye in both themes during task-testing.
- Browser day ≠ household day near midnight: the one-day margin (Step 1) avoids a 400; the highlight and the window switch to the answer's `today` once it arrives.

## Changes since the previous version

—
