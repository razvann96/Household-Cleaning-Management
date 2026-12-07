---
task: today-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Today page with the daily plan, one-tap Done and Undo

## Summary

The `today` route gets a real `TodayView` instead of `PlaceholderView`. A new Pinia store `plan.js` loads `GET /households/:id/plan/today`, completes a chore (`POST .../completions`, `{ status: "done" }`) and undoes it (`DELETE .../completions/:completionId`), then fetches the plan again without a loading flash. The page shows the minutes summary, one `PlanRow` per planned chore, a collapsed "later" section, an Undo snackbar and one inline message for failures. No API change, no new dependency.

## Context

- `web/src/stores/chores.js`: the store pattern to copy (`state` idle/loading/loaded/error, `fail(status)`, no request when `currentId` is null, a 404 counted as success in `remove`).
- `web/src/views/RoomsView.vue`, `RoomView.vue`: `idle` counts as loading; `BaseState` for loading, error and empty. No Rooms page has a Retry button: only `App.vue` (`onboarding.retry`). This plan adds one on Today (a small departure from the scope's "as on the Rooms pages").
- `web/src/components/ChoreRow.vue`: due badge = translated text plus a supporting colour (`DUE_COLORS`), keys `rooms.due.*`, minutes `rooms.chore.minutes`. The keys are reused; the one-line `DUE_COLORS` map is copied into `PlanRow` (it is a local `const` of a `<script setup>` component, not exported; a shared module for one line is not worth a file).
- `api/src/plan.js` `buildPlan` → `{ day, budget, used, left, chores, later }`; entries are chore records with `due`, `room: { id, name }`, `minutes`, `priority`; `left` is already floored at 0.
- `api/src/routes/households.js`: the POST answers 201 `{ completion, chore }`; the completion is `{ id, chore: { id, title }, room, by, status, doneAt, minutes }`; 409 when the chore is already completed that day (D73); the DELETE answers 204 or 404 `Completion not found`.
- `web/src/__tests__/App.spec.js` mounts `/` with the real `routes` and checks only that the `h1` is `pages.today.title` (with `get` rejecting). TodayView therefore renders `BasePage` with that title in every state; the plan store, like the chores store, fails without a request when there is no current household. No existing test is expected to change (TEST-7).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/plan.js` | create | `usePlanStore`: plan, state, pending IDs; `load`, `complete`, `undo`, `isPending` |
| 2 | `web/src/components/PlanRow.vue` | create | one planned chore: title, due badge, room · minutes, Done button |
| 3 | `web/src/views/TodayView.vue` | create | the page: states, summary, rows, later section, message, Undo snackbar |
| 4 | `web/src/router/index.js` | modify | `today` → lazy `TodayView.vue`; `placeholder` stays for History |
| 5 | `web/src/i18n/locales/today/ro.json` | create | Romanian texts, top key `today` (VUE-5) |
| 6 | `web/src/i18n/locales/today/en.json` | create | English texts, same keys |
| 7 | `web/src/stores/__tests__/plan.spec.js` | create | store tests |
| 8 | `web/src/views/__tests__/TodayView.spec.js` | create | page tests |

## Steps

### Step 1. Store `web/src/stores/plan.js` (VUE-2, VUE-3)

Setup store `"plan"`: `plan = ref(null)`, `state = ref("idle")`, `errorStatus = ref(null)`, `pending = ref([])` (chore IDs with a POST running). Paths: `planPath()` = `/households/${currentId}/plan/today`, `choresPath()` as in `chores.js`.

Two load paths:

- `load()`: the page's load, called on mount. Without `currentId` → `fail(null)`, no request. Else `state = "loading"`, `await fetchPlan()`, `state = "loaded"`; on error `fail(status)`. Because the page calls it on every mount and it shows loading first, a household switch needs no `reset()` from `OnboardingView`.
- `refresh()`: after a write. Never touches `state` (the list, the open later section and the snackbar stay mounted) and never rejects: it catches every error itself, so callers may start it without awaiting. A failure keeps the current, locally trimmed plan and shows nothing; the next visit loads again.

Only the newest request may write the plan. No filter on pending chores is needed (C1): every successful POST calls `drop()` and then `refresh()`, which bumps `latest` synchronously, so any GET started before that write is discarded; a chore whose POST still runs stays in the plan, disabled.

```javascript
let latest = 0;
async function fetchPlan() {
  const request = ++latest;
  const answer = await get(planPath());
  if (request === latest) plan.value = answer;
}
```

`drop(id)` removes the chore from both `chores` and `later` of the current plan. `isPending(id)` returns `pending.value.includes(id)`.

`complete(chore)`: the row stays, disabled, while the POST runs (R9) and stays on failure (R7); it leaves on success, before the GET answers (R5).

```javascript
async function complete(chore) {
  if (pending.value.includes(chore.id)) return null; // a second tap sends nothing (R9)
  pending.value = [...pending.value, chore.id];
  try {
    const { completion } = await post(`${choresPath()}/${chore.id}/completions`, { status: "done" });
    drop(chore.id);
    refresh(); // not awaited: Undo shows at once; refresh() never rejects
    return completion;
  } catch (error) {
    if (error instanceof ApiError && error.status === 409) refresh(); // done elsewhere (R7)
    throw error;
  } finally {
    pending.value = pending.value.filter((id) => id !== chore.id);
  }
}
```

`undo(completion)`: `del(`${choresPath()}/${completion.chore.id}/completions/${completion.id}`)`; a 404 `ApiError` counts as undone (R8, as `chores.remove`), any other error is rethrown before the refresh; then `await refresh()`.

### Step 2. Component `web/src/components/PlanRow.vue` (VUE-1, VUE-6)

Props `chore` (required), `pending` (Boolean). Emits `done`. Markup as `ChoreRow`: an `<li>` with a first line of title (`text-body-1 font-weight-medium`), due chip (`data-testid="due-badge"`, text `t(`rooms.due.${chore.due}`)`, colour from the same `{ overdue: "error", today: "warning" }` map), `<v-spacer />` and a Done `v-btn` (`color="primary"`, `variant="tonal"`, `min-height="44"`, `:disabled="pending"`, `:loading="pending"`, `:aria-label="t('today.doneLabel', { title: chore.title })"`, `data-testid="done"`, text `t("today.done")`); a second line `text-body-2 text-medium-emphasis`: `chore.room?.name` · `t("rooms.chore.minutes", { n: chore.minutes })`.

### Step 3. Page `web/src/views/TodayView.vue` (VUE-1, VUE-5)

`onMounted(() => plan.load())`. `loading` = state `idle` or `loading` (as `RoomsView`). Template inside `<BasePage :title="t('pages.today.title')">`:

1. loading → `BaseState type="loading"`.
2. error → `BaseState type="error" :message="t('today.error.load')"` and a `v-btn` (`min-height="44"`, `data-testid="plan-retry"`, text `t("today.retry")`) calling `plan.load()`.
3. loaded and both lists empty → `BaseState type="empty" :message="t('today.empty')"`.
4. else the content:
   - summary `<p data-testid="plan-summary">` with `t("today.summary", { left, budget, used })` from the API's values (not recomputed);
   - the message (below) when set;
   - `chores` as `<ul class="pa-0" style="list-style: none">` of `PlanRow`, `:pending="plan.isPending(chore.id)"`, `@done="onDone(chore)"`; when `chores` is empty but `later` is not, `<p>` `t("today.noneFits")` instead of the list (no empty-state text then);
   - `later` only when non-empty: `<v-expansion-panels>` with one `<v-expansion-panel>` (`data-testid="later"`), title `t("today.later", { n: later.length })`, text = the same `PlanRow` list. The panel starts closed; Vuetify renders the panel text only after the first open (it has an `eager` prop to change that), so rows are absent until it is expanded. If the test shows otherwise, replace it with a `v-btn` with `aria-expanded` and a `v-if` list.

Message (R7, R8): local `message = ref(null)`, `{ type: "error" | "info", key }`, shown as `<v-alert :type="message.type" variant="tonal" data-testid="plan-message">` with `t(message.key)` (`v-alert` error has `role="alert"`). Not `closable` (C2): Vuetify's close button is under 44 px (VUE-6) and its label comes from Vuetify's locale, not vue-i18n (VUE-5). The message clears at the start of every Done and Undo, and on leaving the page (local state).

Undo snackbar (R6): local `done = ref(null)` (the last completion), `snackbar = ref(false)`, `noticeKey = ref(0)`. Placed after the state branches inside `BasePage`, so a refresh never unmounts it. `<v-snackbar :key="noticeKey" v-model="snackbar" :timeout="8000" data-testid="undo-snackbar">`: text `t("today.completed", { title: done.chore.title })`, actions slot: `v-btn` (`min-height="44"`, `:disabled="undoing"`, `data-testid="undo"`) `t("today.undo")`. A second Done while it is open replaces `done`; the `:key` change remounts the snackbar so its 8 s timer starts again (Vuetify starts the timer on activation, not on content change).

```javascript
async function onDone(chore) {
  message.value = null;
  try {
    const completion = await plan.complete(chore);
    if (completion) {
      done.value = completion;
      noticeKey.value += 1;
      snackbar.value = true;
    }
  } catch (error) {
    const already = error instanceof ApiError && error.status === 409;
    message.value = already
      ? { type: "info", key: "today.alreadyDone" }
      : { type: "error", key: "today.error.complete" };
  }
}
```

`onUndo()`: `message = null`, `snackbar = false`, `undoing = true`, `await plan.undo(done.value)`; on error `message = { type: "error", key: "today.error.undo" }`; finally `undoing = false`. Never shows `error.message` (VUE-5).

### Step 4. Router `web/src/router/index.js`

`today`: `component: () => import("../views/TodayView.vue")`, `meta: { requiresAuth: true }` (`titleKey` dropped: only `PlaceholderView` reads it, as for `rooms`). Keep `placeholder` and its comment, now naming History only (TD-web-layout-shell-1 stays open for History).

### Step 5. Texts `locales/today/{ro,en}.json`

Keys (EN / RO). The Romanian summary uses "min" to avoid the "de" plural gap (TD-rooms-chores-views-F2).

| Key | English | Romanian |
| --- | --- | --- |
| `summary` | `{left} of {budget} min left · {used} min done` | `Mai ai {left} din {budget} min · {used} min făcute` |
| `done` | `Done` | `Gata` |
| `doneLabel` | `Done: {title}` | `Gata: {title}` |
| `later` | `If you have more time ({n})` | `Dacă mai ai timp ({n})` |
| `empty` | `Nothing due today.` | `Nimic de făcut azi.` |
| `noneFits` | `No chore fits the time left today.` | `Nicio treabă nu încape în timpul rămas azi.` |
| `retry` | `Try again` | `Încearcă din nou` |
| `completed` | `{title} done` | `{title}: gata` |
| `undo` | `Undo` | `Anulează` |
| `alreadyDone` | `This chore was already done today.` | `Treaba a fost deja făcută azi.` |
| `error.load` | `Today's plan could not be loaded.` | `Planul de azi nu a putut fi încărcat.` |
| `error.complete` | `The chore could not be marked done. Try again.` | `Treaba nu a putut fi marcată. Încearcă din nou.` |
| `error.undo` | `The check-off could not be undone. Try again.` | `Bifarea nu a putut fi anulată. Încearcă din nou.` |

## Interfaces and data

- Screen `/` (Today): summary, planned rows with Done, collapsed "If you have more time (N)", Undo snackbar (8 s), inline message; loading, error with Retry, empty.
- API calls (existing, unchanged): `GET /api/households/:id/plan/today`; `POST /api/households/:id/chores/:choreId/completions` body `{ "status": "done" }` → 201 `{ completion, chore }`, 409 already done today; `DELETE /api/households/:id/chores/:choreId/completions/:completionId` → 204, 404.
- No data model, configuration or dependency change.

## Tests

`http.js` mocked as in `chores.spec.js` (real `ApiError`); the household store set to `householdIds = ["h1"]`. Store tests cover only what the page cannot show (no request without a household, races); the page tests cover the user-visible behaviour, so no behaviour is tested twice (TEST-3). The view tests mount through the real `routes` at `/` with `createAppI18n`, `createAppVuetify`, Pinia; the snackbar is read through `document.body` (teleported), as `App.spec.js` does. The 8 s timer is not tested.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `stores/__tests__/plan.spec.js` | `load` GETs `/households/h1/plan/today`, sets `plan` and `loaded`; a failure sets `error` with the status; without a household: `error`, no request | R2, R10 | new |
| T2 | same | a second `complete(c1)` while the first POST is pending sends no POST and resolves `null` | R9 | new |
| T3 | same | two refreshes answered out of order: the older answer does not overwrite the newer plan | R5 | new |
| T4 | same | `complete(c1)` and `complete(c2)` pending; c1's POST succeeds and its refresh GET answers with c2: c2 stays in the plan and `isPending("c2")`; c2's POST then answers 500: c2 is still in the plan (C1) | R7, R9 | new |
| T5 | `views/__tests__/TodayView.spec.js` | at `/`: no `pages.comingSoon` text; summary shows left 20 of budget 30; 2 rows with title, room name, minutes, due text and a Done button named with `doneLabel` | R1, R2, R3 | new |
| T6 | same | 3 `later` chores: header shows 3, their titles absent until the panel is clicked, present after; no `later` panel when `later` is empty | R4 | new |
| T7 | same | Done: one POST with `{ status: "done" }` to `.../chores/c1/completions`, the row leaves, a second GET; the snackbar shows "<title> done"; Undo sends the DELETE to `.../chores/c1/completions/c1--2026-12-07` and a third GET | R5, R6 | new |
| T8 | same | POST 500: the row stays, `error.complete` shows, no second GET; POST 409: `alreadyDone` shows and the plan is fetched again | R7 | new |
| T9 | same | Undo DELETE 500 shows `error.undo`; Undo 404 shows no message and the plan is fetched again | R8 | new |
| T10 | same | plan GET fails: `error.load` and Retry; Retry GETs again and shows the rows; empty `chores` and `later`: `today.empty` | R10 | new |
| T11 | same | in `en`: summary, Done label and later header are the English texts | R11 | new |
| T12 | `i18n/__tests__/locales.spec.js` | the `today` files have the same keys in both languages | R11 | existing |
| — | all existing web and API tests | still pass, unchanged (`App.spec.js` heading test now renders TodayView) | — | existing |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint` (no output); `npm --prefix web run build`. Manual (start, emulators, seeded demo user): at 360 px and desktop width the rows fit, Done and Undo are at least 44 px high; the snackbar closes after about 8 s and pauses while hovered; Done then Undo puts the chore back in the plan.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none new; `PlaceholderView` stays for History (TD-web-layout-shell-1, now History only) | out of scope | `history-infinite-scroll` |

## Size

- Production code: about 290 changed lines in 4 code files (store ~85, view ~145, row ~55, router ~3, with one attribute per line) plus 2 translation files (~20 lines each); new runtime dependencies: none
- Increment budget: fits, tight (6 production files, about 330 lines with the JSON; the code alone under 300)

## Risks

- `v-expansion-panel` renders its text eagerly in jsdom: T6 shows it; fall back to a button with `aria-expanded` and `v-if` (Step 3).
- The snackbar's timer does not restart on a second Done: the `:key` remount covers it; checked manually.
- A pool chore completed by another member keeps showing until a refresh: the 409 path fetches the plan again (R7).
- Silent refresh failure leaves an older summary: accepted; the next visit reloads.

## Changes since the previous version

| Change | Section | Answers |
| --- | --- | --- |
| `keep` filter removed from `fetchPlan`; the `latest` guard alone discards stale answers; reasoning stated | Step 1 | C1 |
| New store test T4: a pending chore survives another chore's refresh and its own failure | Tests | C1 |
| `v-alert` no longer `closable` | Step 3 | C2 |
| `doneLabel` = `Done: {title}` / `Gata: {title}` (visible text in the accessible name) | Step 5 | suggestion 1 |
| `complete` starts `refresh()` without awaiting it; `refresh()` never rejects | Step 1 | suggestion 2 |
| `DUE_COLORS` stated as copied, with the reason | Context | suggestion 3 |
| Store tests reduced to load, double tap, races; POST/DELETE details moved to the page tests; tests renumbered T1–T12 | Tests | suggestion 4 |
