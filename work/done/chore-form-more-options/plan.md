---
task: chore-form-more-options
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: More options in the chore form

## Summary

The chore dialog gets a collapsible "More options" section (new component `ChoreMoreOptions.vue`) with effort, importance, notify, appliance and due day. `choreForm.js` learns the five fields: defaults, checks like the API, the nine-field POST body, the PATCH diff (against normalised stored values) and the API's field errors. Day-key helpers in the household's zone come from a small `days.js` mirroring `api/src/dates.js`; `applianceLabel` moves out of `RoomView.vue` so the select shows the names the room page shows. Web only; no API or store change.

## Context

- `web/src/choreForm.js`: pure logic of the dialog; `toForm`, `checkForm(form, members)`, `newChoreBody`, `choreChanges`, `apiFieldErrors`; numbers kept as text for typed fields.
- `web/src/components/ChoreFormDialog.vue` (183 lines): resets form and errors in the `modelValue` watch; `messages(field)`; general `errorKey`.
- `api/src/validation/chores.js`: effort, importance 1–3 (default 2), notify `never|digest|push` (default `digest`), `applianceType` null or a room type (400 on it, D68), `dueOn` a real day from today to today+730 (D67, D71).
- `api/src/dates.js`: `dayKey` ("en-CA" year-month-day in a zone) and `addDays` (UTC arithmetic); the web has no equivalent.
- `web/src/views/RoomView.vue:59`: private `applianceLabel({ type, name })` (name, else catalog text, else type).
- Stored chore (ARCHITECTURE data model): `appliance` is `{ type, name }` or `null`; `nextDueAt` an ISO string or `null`. Test fixtures lack `importance`, `notify`, `appliance`.
- `chores.timezone` is set whenever the dialog can open (`RoomView` shows `RoomChores` only when the chores store is `loaded`).
- Vuetify 4.3.6: `VExpansionPanelTitle` renders `<button type="button">` (Enter/Space toggle, never submit), min height 48 px; panel text is lazy (rendered on first expand). `VBtnToggle` has no `error-messages`, so a `v-input` wraps it. Lint is `flat/essential`, which includes `vue/no-mutating-props`, so the section uses `defineModel` per field (Vue 3.5).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/days.js` | create | `todayIn(timeZone, now)`, `addDays`, `isDay` on `YYYY-MM-DD` keys (DATA-9 style) |
| 2 | `web/src/applianceLabel.js` | create | `applianceLabel(appliance, { t, te })`, moved from `RoomView.vue` |
| 3 | `web/src/views/RoomView.vue` | modify | import the shared `applianceLabel` (call sites pass `{ t, te }` via a local wrapper) |
| 4 | `web/src/choreForm.js` | modify | five new fields in form, checks, bodies, diff, API errors; `MORE_FIELDS` |
| 5 | `web/src/components/ChoreMoreOptions.vue` | create | the expansion panel with the five fields, hint, messages |
| 6 | `web/src/components/ChoreFormDialog.vue` | modify | holds `more` (open state), today, appliance items; passes them; opens on errors |
| 7 | `web/src/i18n/locales/rooms/en.json` | modify | labels, options, hint, error texts |
| 8 | `web/src/i18n/locales/rooms/ro.json` | modify | same keys in Romanian (VUE-5) |
| 9 | `web/src/__tests__/choreForm.spec.js` | modify | unit tests (T1–T5) |
| 10 | `web/src/views/__tests__/RoomView.spec.js` | modify | component tests (T6–T10); the five-field POST test changes with R7 |

## Steps

### Step 1. `days.js`

Mirror `api/src/dates.js` (no shared package): `todayIn(timeZone, now = new Date())` formats with `Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })`; `addDays(day, n)` as the API; `isDay(text)` as the API's `isDay` (pattern, `Date.parse` not NaN, `addDays(text, 0) === text`). Never call it without a zone (D29).

### Step 2. `applianceLabel.js` and `RoomView.vue`

Move the function body unchanged; signature `applianceLabel({ type, name }, { t, te })`. In `RoomView.vue` keep a local `const label = (appliance) => applianceLabel(appliance, { t, te })` and use it at the three call sites. Behaviour unchanged (existing RoomView appliance tests cover it).

### Step 3. `choreForm.js`

- `ERROR` gains `effort`, `importance`, `notify`, `applianceType`, `dueOn` (keys `rooms.chore.form.error.<field>`). Export `MORE_FIELDS = ["effort", "importance", "notify", "applianceType", "dueOn"]` and `NOTIFY = ["never", "digest", "push"]`, `MAX_DAYS_AHEAD = 730`.
- `toForm(null)` adds `effort: 2, importance: 2, notify: "digest", applianceType: null, dueOn: ""`. `toForm(chore)` adds `effort: chore.effort ?? 2`, `importance: chore.importance ?? 2`, `notify: chore.notify ?? "digest"`, `applianceType: chore.appliance?.type ?? null`, `dueOn: ""` (R5: empty on edit). Effort and importance are numbers (toggle values), not text.
- `checkForm(form, members, { applianceTypes = [], today } = {})`: the third argument is optional, so existing calls keep working; the new checks run only with it given (the dialog always passes it).

```javascript
const inSet = (value, set) => set.includes(value);
if (!inSet(form.effort, [1, 2, 3])) errors.effort = ERROR.effort;
if (!inSet(form.importance, [1, 2, 3])) errors.importance = ERROR.importance;
if (!inSet(form.notify, NOTIFY)) errors.notify = ERROR.notify;
if (form.applianceType !== null && !applianceTypes.includes(form.applianceType)) {
  errors.applianceType = ERROR.applianceType;
}
// "" and null (Vuetify's clear) mean no choice; day keys compare as strings.
if (form.dueOn && !(isDay(form.dueOn) && form.dueOn >= today &&
    form.dueOn <= addDays(today, MAX_DAYS_AHEAD))) {
  errors.dueOn = ERROR.dueOn;
}
```

(Keep the effort/importance/notify/appliance checks unconditional but put the dueOn check behind `today`; with the default `applianceTypes = []` only a non-null appliance fails, which no existing test sets.)

- `newChoreBody` returns the five fields plus `effort`, `importance`, `notify`, `applianceType`, and `dueOn` only when `form.dueOn` is truthy (R7).
- `choreChanges`: compare against the normalised stored values, so a chore without the fields (old fixtures, defaults) yields no spurious change:

```javascript
const stored = toForm(chore);
for (const field of ["effort", "importance", "notify", "applianceType"]) {
  if (form[field] !== stored[field]) {
    changes[field] = form[field]; // applianceType null removes the link (R8)
  }
}
if (form.dueOn) {
  changes.dueOn = form.dueOn; // always sent when picked: it reschedules (D71), also fixed and done one-off
}
```

- `apiFieldErrors`: loop over `["title", "minutes", "assignee", ...MORE_FIELDS]`.

### Step 4. `ChoreMoreOptions.vue`

`<script setup>`; models: `defineModel("open")` (panel value, `null` | `"more"`), `defineModel("effort")`, `"importance"`, `"notify"`, `"applianceType"`, `"dueOn"`. Props: `appliances` (items `[{ value, title }]`, None first), `today` (day key), `chore` (null on add), `timezone`, `errors` (field → key).

Template: `<v-expansion-panels v-model="open">` with one `<v-expansion-panel value="more">`; title `t("rooms.chore.form.more")`, `data-testid="chore-more"`. Inside, in this order:
1. Effort: `<v-input :error-messages hide-details="auto">` around a `v-btn-toggle mandatory divided variant="outlined"` with values 1, 2, 3, each `v-btn min-height="44"`, labels `effortLight|effortMedium|effortHeavy`, `:aria-label="t('rooms.chore.form.effort')"`, testids `chore-effort-1..3`.
2. Importance: the same, values 1–3, labels `importanceLow|Normal|High`, testids `chore-importance-1..3`.
3. Notify: `v-select` items from `NOTIFY` mapped to `t("rooms.chore.form.notify.<value>")`, testid `chore-notify`.
4. Appliance: `v-select :items="appliances"`, testid `chore-appliance`.
5. Due day: `v-text-field type="date" clearable :min="today" :max="addDays(today, MAX_DAYS_AHEAD)" persistent-hint :hint`, testid `chore-due`. `hint` only when `chore`: `t("rooms.chore.form.dueCurrent", { date })` with `date` formatted from `chore.nextDueAt` by `Intl.DateTimeFormat(locale, { timeZone: timezone, dateStyle: "medium" })` (as `ChoreRow`), or `t("rooms.chore.form.dueNone")` when `nextDueAt` is null. A label `dueOn` and, on add, the hint `dueEmptyNew` ("Empty: due today").

Toggle rows use `flex-wrap` so three labels fit at 360 px (VUE-6). About 110 lines.

### Step 5. `ChoreFormDialog.vue`

- Place `<ChoreMoreOptions>` after the assignee select (the add test reads the first `VSelect` of the dialog), before `BaseState`; bind `v-model:open="more"` and `v-model:<field>="form.<field>"` for the five fields; props `appliances`, `today`, `chore`, `timezone="chores.timezone"`, `errors`.
- `const more = ref(null)`; the open watch also sets `more.value = null` and `today.value = todayIn(chores.timezone)` (R1: collapsed at every opening).
- `applianceItems = computed(() => [{ value: null, title: t("rooms.chore.form.noAppliance") }, ...(props.room.appliances ?? []).map((a) => ({ value: a.type, title: applianceLabel(a, { t, te }) }))])`.
- `submit`: `checkForm(form.value, chores.members, { applianceTypes: (props.room.appliances ?? []).map((a) => a.type), today: today.value })`; after local or API errors, `openOnError()` sets `more.value = "more"` when any key of `errors` is in `MORE_FIELDS` (R6, R9). About +25 lines; the dialog stays near VUE-1's 200.

### Step 6. Locale files

Under `rooms.chore.form`: `more`, `effort`, `effortLight|Medium|Heavy`, `importance`, `importanceLow|Normal|High`, `notify` → object `{ label, never, digest, push }`, `appliance`, `noAppliance`, `dueOn`, `dueEmptyNew`, `dueCurrent` (`{date}`), `dueNone`, and `error.effort|importance|notify|applianceType|dueOn` (the last: "Pick a day from today to 2 years ahead."). The same keys in `ro` and `en` (`locales.spec.js` checks this).

## Interfaces and data

- UI: the chore dialog (add and edit) gains a "More options" panel, collapsed at every opening. No new screen or route.
- Requests (existing endpoints): `POST /api/households/:id/chores` body gains `effort`, `importance`, `notify`, `applianceType`, optional `dueOn`; `PATCH …/chores/:choreId` may carry any of them. No API, data model, configuration or dependency change.
- Library: `checkForm(form, members, { applianceTypes, today }?)`; `MORE_FIELDS`; `days.js` exports; `applianceLabel(appliance, { t, te })`.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `choreForm.spec.js` | `checkForm` with context: a valid form gives `{}`; dueOn `2026-12-06` (before today), `2028-12-07` (past 730), `2026-02-30` give `dueOn`; an appliance outside the room types gives `applianceType`; effort 4 gives `effort`; `""` and `null` dueOn give nothing | R5, R6 | new |
| T2 | `choreForm.spec.js` | `newChoreBody` has exactly the nine fields with defaults (2, 2, `digest`, null), and adds `dueOn` when picked | R7 | existing (changed: was "exactly the five fields"; R7 changes the body) |
| T3 | `choreForm.spec.js` | `choreChanges` on a chore without the new fields and an unchanged form gives `{}` (existing assertions kept); importance-only change gives `{ importance }`; appliance → None gives `{ applianceType: null }`; a picked dueOn on a fixed chore gives `{ dueOn }` | R8 | existing, extended |
| T4 | `choreForm.spec.js` | `apiFieldErrors({ dueOn, applianceType })` maps both to their keys | R9 | existing, extended |
| T5 | `choreForm.spec.js` | `todayIn("Pacific/Kiritimati", new Date("2026-12-07T12:00:00Z"))` is `2026-12-08` and `addDays("2026-12-31", 1)` is `2027-01-01` | R5 | new |
| T6 | `RoomView.spec.js` | add: the section is collapsed (no `.v-expansion-panel--active`); after a click on `chore-more`, medium, normal and `digest` are selected and the appliance items are None, the fridge's catalog name, "Old oven"; save without a due day posts exactly the nine fields | R1, R2, R3, R4, R7 | existing (changed: the five-field POST test asserts nine fields) |
| T7 | `RoomView.spec.js` | edit a chore with `effort: 3, importance: 1, appliance: { type: "oven" }`: "heavy" and "low" selected, appliance oven, due hint shows the current day; changing only the importance PATCHes `{ importance }`; re-opening shows the section collapsed | R1, R2, R5, R8 | new |
| T8 | `RoomView.spec.js` | add with the oven picked and dueOn `2027-01-10` (fake `Date` set to 2026-12-07 via `vi.useFakeTimers({ toFake: ["Date"] })`): POST has `applianceType: "oven", dueOn: "2027-01-10"`; then the appliance delete dialog counts the new chore | R4, R5, R7 | new |
| T9 | `RoomView.spec.js` | add with dueOn `2020-01-01`: the dueOn message shows in the open section and `post` is not called | R6 | new |
| T10 | `RoomView.spec.js` | PATCH of a fixed chore with a picked day answered 400 `{ dueOn }`: the translated message shows next to the due field in the opened section | R9 | new |

Existing tests to run again: the whole web suite (the chore dialog, appliance and RoomView tests; `locales.spec.js`). API untouched.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. Manual (task-testing, `start` with the emulators): at 360 px in Romanian the three toggles fit and are ≥ 44 px; the header opens with Enter and Space and Enter in the title field still saves; the native date picker refuses days outside min/max; an overdue chore saves a title change.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | the `action` field is out of scope; an edit keeps the stored one, a new chore has none (no code placeholder) | `chore-form-action` (follow-up in scope) |

## Size

- Production code: about 230 changed lines in 8 files (section ~110, `choreForm.js` ~50, dialog ~25, `days.js` ~25, `applianceLabel.js` ~12, RoomView ~-5, locales ~25 each); new runtime dependencies: none
- Increment budget: fits

## Risks

- Native date input differs per browser (empty while partly typed): an empty value means "no choice", the API still checks the day.
- The panel text is lazy: errors set while collapsed render once `openOnError` expands it; T9 and T10 check this.
- `days.js` duplicates two API helpers: kept identical in behaviour; T5 covers the zone and the year turn.
- Stale appliance on edit (deleted elsewhere): the local check shows the appliance message; the user picks None or another.

## Changes since the previous version

-
