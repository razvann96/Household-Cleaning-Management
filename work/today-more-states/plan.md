---
task: today-more-states
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Partly done, Skip, Postpone and "Did it yesterday" on Today

## Summary

Each `PlanRow` gets a ⋮ `v-menu` (as `ChoreRow`, D96) with four actions. A new pure module maps an action to the completion body and the Undo text; the plan store's `complete` takes the body as a parameter, so pending, drop, refresh, 409 and Undo stay one code path (D101, D102). Postpone opens a new `PostponeDialog` (three presets plus a native date field, D99) whose range comes from the plan's `day` and `days.js` (D100). No API change.

## Context

- `web/src/stores/plan.js`: `complete(chore)` posts `{ status: "done" }`, guards pending, drops the row, refreshes; a 409 refreshes and rethrows; `undo(completion)` deletes by `completion.chore.id` and `completion.id` (works for any day's ID `<choreId>--<day>`).
- `web/src/views/TodayView.vue` (145 lines): `onDone`, one inline message, the keyed Undo snackbar with `today.completed`.
- `web/src/components/PlanRow.vue`: title, due chip, Done; `ChoreRow.vue` holds the ⋮ pattern and the reusable key `rooms.chore.actionsLabel` ("Actions for {title}").
- `web/src/days.js`: `addDays`, `isDay`; `plan.day` is already the household's day key (from the API), so no zone is needed client-side.
- API (completions-api): `status` done/partial/skipped/postponed, `on` up to 7 days back, `until` tomorrow … +30, response `{ completion: { id, chore, status, doneAt, … }, chore }`; 409 when that chore and day already have a completion.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/planActions.js` | create | pure: `completionBody(action, day, until)`, `noticeOf(action, until, locale)`, `formatDay`, `POSTPONE_PRESETS`, `postponeRange(day)` |
| 2 | `web/src/components/PlanRow.vue` | modify | ⋮ menu with four items, disabled while pending; emits `record(action)` |
| 3 | `web/src/components/PostponeDialog.vue` | create | presets, date field with range check, Cancel; emits `postpone(until)` |
| 4 | `web/src/stores/plan.js` | modify | `complete(chore, body = { status: "done" })` |
| 5 | `web/src/views/TodayView.vue` | modify | one `onRecord(chore, action, until?)`; dialog state; action-specific snackbar and 409 texts |
| 6 | `web/src/i18n/locales/today/{ro,en}.json` | modify | new keys (R9) |

## Steps

### Step 1. `planActions.js`

Pure, no Vue import (JS-8). Actions: `done`, `partial`, `skipped`, `postponed`, `yesterday`.

```javascript
export const POSTPONE_PRESETS = [
  { key: "tomorrow", days: 1 },
  { key: "in3", days: 3 },
  { key: "nextWeek", days: 7 },
];
export const MAX_POSTPONE_DAYS = 30; // the API's limit (completions-api)

export const postponeRange = (day) => ({
  min: addDays(day, 1),
  max: addDays(day, MAX_POSTPONE_DAYS),
});

// The body of POST .../completions; minutes are never sent (scope: API default).
export function completionBody(action, day, until) {
  if (action === "yesterday") return { status: "done", on: addDays(day, -1) };
  if (action === "postponed") return { status: "postponed", until };
  return { status: action }; // done | partial | skipped
}
```

A day key is shown with `formatDay(day, locale)`: `Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })` on `${day}T00:00:00Z`, so no zone shift (D99). `formatDay` throws `RangeError` for a missing day, so only `noticeOf` calls it, and only when `until` is set (C1):

```javascript
// The snackbar's key and params; `day` only for Postpone, the one action with `until`.
export function noticeOf(action, until, locale) {
  const key = `today.notice.${action}`; // done | partial | skipped | postponed | yesterday
  return until ? { key, params: { day: formatDay(until, locale) } } : { key, params: {} };
}
```

### Step 2. `PlanRow.vue`

- Emits `done` (unchanged) and `record` with the action name. Done is already `:disabled="pending"`; unchanged.
- After Done, a `v-menu` whose activator is a 44 × 44 icon `v-btn` with `<span aria-hidden="true">⋮</span>`, `aria-label` `t('rooms.chore.actionsLabel', { title })`, `data-testid="plan-actions"`, `:disabled="pending"` (R8, the only new disabled binding).
- Items (`min-height="44"`), in order: Partly done (`partial`), Skip (`skipped`), Postpone… (`postponed`), Did it yesterday (`yesterday`); `data-testid="plan-<action>"`; each `@click="emit('record', action)"`. Render them from a local array of `{ action, key }`.

### Step 3. `PostponeDialog.vue`

Modelled on `ChoreDeleteDialog` (`modelValue`, `update:modelValue`, `max-width="480"`). Props: `chore` (title), `day` (the plan's day). Emits `postpone(until)`.

- `range = computed(() => (isDay(props.day) ? postponeRange(props.day) : null))`: the day is `undefined` before the first load, and `addDays(undefined, …)` throws, so nothing calls `addDays` without a day (critique suggestion).
- On open (watch `modelValue`): `picked = ""`, `error = null`.
- Card title `today.postpone.title` with the chore's title. Three preset buttons (44 px, `data-testid="postpone-<key>"`, `:disabled="!range"`), each emits `postpone(addDays(day, days))` and closes.
- `v-text-field type="date"` (`v-model="picked"`, `:min="range?.min"`, `:max="range?.max"`, label `today.postpone.pick`, `:error-messages`), then Cancel and a "Postpone" confirm (`data-testid="postpone-confirm"`, `:disabled="!range"`).
- `confirm()`: when `!range` return; when `!isDay(picked) || picked < range.min || picked > range.max`, set `error = t("today.postpone.range")` and send nothing (R4, VUE-7); else emit and close.
- The dialog does not call the store; the view does (one place for pending, errors and the snackbar).

### Step 4. `plan.js`

`complete(chore, body = { status: "done" })`: the same body as now, with `body` instead of the literal. Everything else (pending guard, drop, refresh, 409 refresh) unchanged; existing tests stay valid.

### Step 5. `TodayView.vue`

- Replace `onDone` by `onRecord(chore, action, until)`: `message = null`; `completion = await plan.complete(chore, completionBody(action, plan.plan.day, until))`; on success set `done = { completion, action, until }`, bump `noticeKey`, open the snackbar.
- 409: `{ type: "info", key: action === "yesterday" ? "today.alreadyRecorded.yesterday" : "today.alreadyRecorded.today" }` (R7); other errors `today.error.complete` (R8, unchanged).
- `@done="onRecord(chore, 'done')"`; `@record="(action) => onAction(chore, action)"`, where `onAction` opens the dialog for `postponed` (`postponing = chore`, `postponeOpen = true`) and calls `onRecord` otherwise. The dialog's `postpone(until)` calls `onRecord(postponing, "postponed", until)`.
- `PostponeDialog` mounted once, outside the state branches next to the snackbar (a refresh never unmounts it), `:day="plan.plan?.day"`, always mounted with `chore` nullable (as `ChoreDeleteDialog`), so the close transition keeps its title.
- Snackbar text: a computed `notice = noticeOf(done.action, done.until, locale.value)`, then `t(notice.key, { title: done.completion.chore.title, ...notice.params })`; `until` is `undefined` for every action except Postpone, so no day is formatted then (C1). Undo passes `done.completion` (R6).
- Keep the file under about 200 lines (VUE-1); the mapping lives in `planActions.js`.

### Step 6. Translations

Move `today.completed` to `today.notice.done`; replace `today.alreadyDone` by `today.alreadyRecorded.{today,yesterday}`; add `today.actions.{partial,skipped,postponed,yesterday}`, `today.notice.{partial,skipped,postponed,yesterday}`, `today.postpone.{title,tomorrow,in3,nextWeek,pick,range,confirm,cancel}`. Same keys in both files (VUE-5). `today.error.complete` now serves every action: EN text becomes neutral, "The chore could not be recorded. Try again."; RO ("Treaba nu a putut fi marcată…") already fits and stays. EN examples: "Partly done", "Skip", "Postpone…", "Did it yesterday"; "{title}: partly done", "{title} skipped", "{title} postponed to {day}", "{title} recorded for yesterday"; "Something was already recorded for this chore today." / "…yesterday."; "Pick a day from tomorrow to 30 days ahead."

## Interfaces and data

- UI: Today row ⋮ → Partly done, Skip, Postpone…, Did it yesterday. Postpone dialog: Tomorrow, In 3 days, Next week, date field + Postpone, Cancel.
- Requests (existing route): `POST /api/households/:id/chores/:choreId/completions` with `{ status: "partial" }`, `{ status: "skipped" }`, `{ status: "postponed", until: "YYYY-MM-DD" }`, `{ status: "done", on: "YYYY-MM-DD" }`; Undo `DELETE .../completions/:completionId`.
- Store: `complete(chore, body?)`. No data model change, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/planActions.spec.js` | `completionBody` for all five actions with day 2026-12-07 (`on: "2026-12-06"`; `until` passed through); `postponeRange("2026-12-31")` crosses the year (`2027-01-01` … `2027-01-30`); `noticeOf("skipped", undefined, "en")` returns empty params without throwing (C1) | R2–R6 | new |
| T2 | `web/src/views/__tests__/TodayView.spec.js` | a plan row and a later row each open a ⋮ with the four items; the button's `aria-label` is `rooms.chore.actionsLabel` with the title | R1 | new |
| T3 | same | Skip: one POST `{ status: "skipped" }`, row leaves, plan fetched again, snackbar shows the "skipped" text (a notice without `until`, C1) | R3, R6 | new |
| T4 | same | Partly done: POST `{ status: "partial" }` without `minutes` | R2 | new |
| T5 | same | Postpone → "In 3 days": POST `until: "2026-12-10"`; snackbar names the day; Undo sends the DELETE with the returned ID and refetches | R4, R6 | new |
| T6 | same | Postpone with a picked day `2027-01-07` (+31): no POST, the field shows the range error | R4 | new |
| T7 | same | Did it yesterday: POST `{ status: "done", on: "2026-12-06" }`; a 409 answer shows the "yesterday" text, not the "today" one, and refetches | R5, R7 | new |
| T8 | same | with a Skip POST pending, Done on that row is disabled and a tap sends no second POST | R8 | new |
| T9 | same | in EN the four menu items, the presets and a notice are English | R9 | new |
| T10 | `TodayView.spec.js`, `plan.spec.js` | the existing Done, Undo, 409, refresh-order and pending tests (keys renamed in Step 6 updated) | regression | existing |

Menu items and the dialog are teleported: use the spec's `inBody` helper, as `RoomView.spec.js` does for `chore-actions`. Mount with a fixed `PLAN.day` of 2026-12-07; no fake clock is needed (days come from the plan).

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. The API is untouched, so its suite is not rerun (rule 8).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | "Did it yesterday" covers only yesterday, by scope; no code stub | today-past-days (follow-up, scope) |

## Size

- Production code: about 230 changed lines in 7 files (`planActions.js` ~45, `PlanRow.vue` ~35, `PostponeDialog.vue` ~95, `plan.js` ~3, `TodayView.vue` ~40, two locale files ~25 each, JSON); new runtime dependencies: none
- Increment budget: fits (≤ 300 lines, ≤ 10 files)

## Risks

- `plan.day` stale after local midnight with the page open: the API answers 400 for a now-past `until`/`on`; the view shows the general error and the next visit reloads. Accepted (as today-ui).
- A ⋮ button more per row worsens the 360 px layout of KI-today-ui-1: check at 360 px in task-testing; record it in `KNOWN_ISSUES.md` if worse (scope, out of scope).
- `TodayView.vue` crossing ~200 lines (VUE-1): the mapping and formatting live in `planActions.js`; if still over, move the snackbar into its own component.

## Changes since the previous version

| Item | Change |
| --- | --- |
| C1 | `noticeOf(action, until, locale)` returns `{ key, params }` and formats the day only when `until` is set (Step 1 snippet, Step 5); T1 checks a notice without `until`, T3 the Skip snackbar |
| Suggestion: dialog day | `PostponeDialog` computes the range only when `day` is a day key; presets and confirm disabled until then (Step 3) |
| Suggestion: error text | EN `today.error.complete` made neutral ("could not be recorded"); RO already neutral (Step 6) |
| Suggestion: Done pending | Step 2 and Files: Done is already disabled while pending; only ⋮ gets `:disabled` |
