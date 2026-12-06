---
task: onboarding-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Onboarding from a home template

## Summary

A new Pinia household store loads the profile (`GET /api/me`) once per signed-in uid. The current household is the last entry in `householdIds`. The rooms and chores stores read the household from it, so `config.js` and `VITE_DEMO_HOUSEHOLD_ID` go (TD-rooms-chores-views-1). The guard sends a user with no household to a new `/onboarding` page. If the profile load fails, the guard does not redirect: the App shell shows an error with a retry. The onboarding page lists the templates, sorted by room count, takes a name and calls `POST /api/households`. It then resets the rooms and chores stores and opens Rooms. Settings gets a "New household" link.

## Context

- `web/src/stores/rooms.js` and `chores.js` call `getHouseholdId()` from `config.js` and fail with `errorStatus: null` when it returns null. That behaviour stays, with the store as the new source.
- `web/src/router/index.js`: `authGuard` is exported and the tests add it to their own router (D51). Vue Router 5.6.1 skips the guards for a navigation to the current location unless it passes `force: true` (`dist/vue-router.cjs:3011`).
- `GET /api/me` returns `{ id, displayName, email, locale, householdIds }`, or 404 when there is no profile. `GET /api/catalog/templates` returns `[{ id, roomTypes: [...] }]` in ID order (KI-chore-catalog-api-1). The counts are studio 4, apartment 7 and house 11.
- `POST /api/households` checks the body with `parseCreateBody`: `name` trimmed to 1–60 characters, an IANA `timezone`, `templateId` from the catalog and an optional `locale` (`ro`/`en`). The answers are 201 with the household, 400 with `fields`, or 409.
- Template names come from `catalog.templates.<id>` in the web catalog locale.
- Pinia setup stores have no `$reset()` unless they define one, so the rooms and chores stores get a `reset()` action.
- `SettingsView.spec.js` mounts without a router and mocks `http.js` as `{ get }`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/api/http.js` | modify | export `post` |
| 2 | `web/src/stores/household.js` | create | `householdIds`, `state`, `currentId`, `ensureLoaded(uid)`, `create(body)` |
| 3 | `web/src/stores/rooms.js` | modify | household from the store; `reset()` |
| 4 | `web/src/stores/chores.js` | modify | household from the store; `reset()` |
| 5 | `web/src/config.js` | delete | replaced by the store (R2) |
| 6 | `web/src/router/index.js` | modify | `/onboarding` route; the guard loads the profile and redirects |
| 7 | `web/src/App.vue` | modify | profile-error gate with a retry on protected pages (R4) |
| 8 | `web/src/views/OnboardingView.vue` | create | template cards, name field, create, back link |
| 9 | `web/src/views/SettingsView.vue` | modify | "New household" link |
| 10 | `web/src/i18n/locales/onboarding/{ro,en}.json` | create | top-level key `onboarding` |
| 11 | `web/.env.example` | modify | remove `VITE_DEMO_HOUSEHOLD_ID` and its comment |

README (lines 23, 69, 83, 112) and `docs/ARCHITECTURE.md` (lines 62, 63, 89, 93, D34): task-doc-updates owns these documents (AGENTS.md). It removes the variable and states that onboarding needs `npm --prefix api run seed:catalog` (R11).

## Steps

### Step 1. `http.js`

Add `export const post = (path, body) => request("POST", path, body);`.

### Step 2. Household store (R1, R4, R8, R9)

Write a setup store (VUE-2). It does not import the rooms or chores stores, because they import it.

```javascript
const householdIds = ref([]);
const state = ref("idle"); // idle | loading | loaded | error
let loadedFor = null; // the uid whose profile is loaded; stores outlive sign-out (KI-auth-web-google-3)
let pending = null; // a switch to another uid mid-load reuses it; unlikely, and the next call reloads
const currentId = computed(() => householdIds.value.at(-1) ?? null);

// Once per uid; a failed load runs again at the next call (R1, R4). Shares one in-flight promise.
function ensureLoaded(uid) {
  if (state.value === "loaded" && loadedFor === uid) return Promise.resolve();
  pending ??= load(uid).finally(() => { pending = null; });
  return pending;
}
async function load(uid) {
  state.value = "loading";
  try {
    const profile = await get("/me");
    householdIds.value = Array.isArray(profile?.householdIds) ? profile.householdIds : [];
    loadedFor = uid;
    state.value = "loaded";
  } catch {
    householdIds.value = []; // a 404 or 500 is a failure, never "no household" (R4)
    state.value = "error";
  }
}
```

`create(body)` calls `post("/households", body)` and then sets `householdIds.value = [...householdIds.value, household.id]`. It returns the household. When `post` throws, the ApiError propagates and the state is unchanged (R9). The store returns `householdIds`, `state`, `currentId`, `ensureLoaded` and `create`. Tests seed the store with `useHouseholdStore().householdIds = ["h1"]`.

### Step 3. Rooms and chores stores (R2, R8)

- Replace `getHouseholdId()` with `useHouseholdStore().currentId`, read inside `load()`. Delete the `config.js` import.
- Add `reset()`. Rooms: `rooms = []`, `state = "idle"`, `errorStatus = null`. Chores: the same, plus `timezone = null`. Export it.
- Delete `web/src/config.js`.

### Step 4. Router (R3, R4)

Add `{ path: "/onboarding", name: "onboarding", component: () => import("../views/OnboardingView.vue"), meta: { requiresAuth: true } }` (VUE-4). Extend the guard after the two existing checks:

```javascript
if (to.meta.requiresAuth) {
  const household = useHouseholdStore();
  await household.ensureLoaded(auth.user.uid);
  // A failed load proves nothing: App shows the error and a retry, never onboarding (R4).
  if (household.state === "loaded" && !household.currentId && to.name !== "onboarding") {
    return { name: "onboarding" };
  }
}
```

### Step 5. App shell gate (R4)

In `App.vue`, `showProfileError` is true when `auth.user`, `route.meta.requiresAuth` and `household.state === "error"` all hold. Then the shell shows `<BaseState type="error" :message="t('onboarding.profileError')" />` and a `v-btn` (`data-testid="profile-retry"`, at least 44 px high, VUE-6, `:loading="household.state === 'loading'"` so a double click sends one request) instead of `<RouterView />`. The navigation stays. `retry()` runs:

```javascript
await household.ensureLoaded(auth.user.uid);
if (household.state === "loaded") {
  // force: the same path skips the guards otherwise, and the guard decides on onboarding (R3).
  await router.replace({ path: route.path, query: route.query, hash: route.hash, force: true });
}
```

### Step 6. Onboarding page (R5–R10)

`OnboardingView.vue` uses `<script setup>` and `BasePage` with the title `onboarding.title`, and stays under about 160 lines (VUE-1). The template list, the selection, the name and the errors are local state (VUE-2: used by one component).

- On mount: `get("/catalog/templates")`, sorted with `[...list].sort((a, b) => a.roomTypes.length - b.roomTypes.length)` (R5). The page shows `BaseState` loading, then `BaseState` error with `onboarding.error.templates` on failure.
- Each template is a `v-col` (`cols="12" sm="4"`) holding a clickable `v-card` (default `div`, not `tag="button"`: `v-card-title` is a `div`, which a `<button>` may not contain). It gets `role="button"`, `tabindex="0"` (VCard does not set one), `:aria-pressed`, `@click`, `@keydown.enter.prevent` and `@keydown.space.prevent` calling `choose(id)`, `min-height="44"` and `data-testid="template-<id>"`. The variant is `tonal` when selected and `outlined` otherwise. The card title is `templateName(id)`, which is `catalog.templates.<id>` when `te` finds it and the ID otherwise. The subtitle is `t("onboarding.rooms", roomTypes.length)`.
- `choose(id)` sets `selected`, sets `name` to `templateName(id)` and clears both errors (R6). The `v-form` with `v-text-field` (`label` `onboarding.nameLabel`, `:error-messages`) and the create button (`:loading="pending"`) appear only after a choice.
- `submit()`:

```javascript
// Same limit as checkName in api/src/validation/households.js (MAX_NAME_LENGTH there).
const MAX_NAME_LENGTH = 60; // top level of <script setup>
const trimmed = name.value.trim();
if (trimmed.length < 1 || trimmed.length > MAX_NAME_LENGTH) { // as checkName in the API (VUE-7)
  nameError.value = "onboarding.error.name";
  return;
}
pending.value = true; nameError.value = null; errorKey.value = null;
try {
  await household.create({ name: trimmed, templateId: selected.value,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, locale: locale.value }); // R7
  rooms.reset(); chores.reset(); // the previous household's data never shows (R8)
  await router.push({ name: "rooms" });
} catch (error) {
  if (error instanceof ApiError && error.fields.name) nameError.value = "onboarding.error.name";
  else errorKey.value = "onboarding.error.create"; // 409, other 400s, network (R9)
} finally { pending.value = false; }
```

  Decision for R6: the API's `fields.name` is English developer text (VUE-5), so the page shows the translated name message whenever the API returns `fields.name`. The `validation-messages` follow-up brings per-field texts. Only `errorKey` is shown, as `BaseState` error under the form.
- When `household.currentId` is set, a `v-btn` link to `/rooms` (`onboarding.back`, `data-testid="onboarding-back"`) appears above the cards (R10).

### Step 7. Settings (R10)

Add a section above the status block with a `v-btn` `to="/onboarding"` (`onboarding.newHousehold`, `data-testid="new-household"`). Do not import the household store.

### Step 8. Translations and `.env.example`

`onboarding/{ro,en}.json` holds the same keys in both languages (VUE-5, checked by `locales.spec.js`): `title`, `intro`, `rooms` (`"no rooms | {n} room | {n} rooms"`; Romanian `"nicio cameră | {n} cameră | {n} camere"`), `nameLabel`, `create`, `back`, `newHousehold`, `profileError`, `retry`, and `error.templates`, `error.name` (1–60 characters), `error.create`. In `web/.env.example`, delete the `VITE_DEMO_HOUSEHOLD_ID` line and its comment.

## Interfaces and data

- Screens: `/onboarding` (new, protected) shows the template cards, then the name field, the create button and, when a household exists, a back link. Settings gains "New household". Protected pages show a profile-error state with a retry button.
- HTTP use (no API change): `GET /api/me`, `GET /api/catalog/templates`, `POST /api/households` with `{ name, templateId, timezone, locale }`.
- Store: `useHouseholdStore()` returns `{ householdIds, state, currentId, ensureLoaded(uid), create(body) }`. Rooms and chores gain `reset()`.
- Configuration: `VITE_DEMO_HOUSEHOLD_ID` is removed. No new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/stores/__tests__/household.spec.js` | `householdIds: ["a","b"]` → `currentId` `b`; a second `ensureLoaded("u1")` makes no request; `ensureLoaded("u2")` reloads | R1 | new |
| T2 | same | a rejected `get` (`ApiError(500)`) gives `state` `error` and `currentId` null; the next call loads again | R4 | new |
| T3 | same | `create` posts the body, then `currentId` is the new ID; a rejected `post` (409) rethrows and `currentId` is unchanged | R8, R9 | new |
| T4 | `stores/__tests__/rooms.spec.js`, `chores.spec.js` | the `config.js` mock is replaced by seeding the household store with `["h1"]`; the "no household ID" test seeds `[]`; one new assertion each that `reset()` clears the data | R2, R8 | existing, changed (TEST-7: R2) |
| T5 | `router/__tests__/guard.spec.js` | mock `@/api/http.js` `get`. `/me` with `householdIds: []` → `/rooms` lands on `/onboarding`; `/onboarding` itself stays | R3 | new |
| T6 | same | `/me` rejects with `ApiError(500)` → path stays `/rooms` | R4 | new |
| T7 | same | the existing "stays after reload" and "sign-in → today" tests get a `/me` mock with `["h1"]` | R3 | existing, changed (TEST-7: R3) |
| T8 | `src/__tests__/App.spec.js` | with the household store in `error` on `/rooms`, the shell shows `onboarding.profileError` and the retry button; retry with `/me` resolved shows the Rooms heading. Remove the `config.js` mock | R4 | new, plus existing changed (TEST-7: R2) |
| T9 | `views/__tests__/OnboardingView.spec.js` | the cards show Studio, 2–3 room apartment, House in that order, with "4 rooms", "7 rooms" and "11 rooms" (summaries mocked in ID order) | R5 | new |
| T10 | same | choose a template, set the name to spaces, press create → the message is next to the field and `post` is not called; a `post` rejected with `ApiError(400, …, { name })` also shows it | R6 | new |
| T11 | same | choose "house" in English → `post` gets `templateId: "house"`, `locale: "en"`, `timezone: Intl.DateTimeFormat().resolvedOptions().timeZone` (computed in the test); then the route is `rooms`, the household store's `currentId` is the new ID and the rooms store is `idle` | R7, R8 | new |
| T12 | same | `post` rejects with `ApiError(409)` → `onboarding.error.create` is shown, the route stays `onboarding` and `currentId` is unchanged | R9 | new |
| T13 | same + `SettingsView.spec.js` | with a household, the back link points to `/rooms`; Settings has a link to `/onboarding` (add a memory router to its mount) | R10 | new |
| T14 | `views/__tests__/RoomsView.spec.js`, `RoomView.spec.js`, `SignInView.spec.js` | the `config.js` mock is replaced by seeding the household store with `["h1"]`. In `SignInView.spec.js`, `get` answers `/me` with `{ householdIds: ["h1"] }` so the guard does not redirect | R2, R3 | existing, changed (TEST-7) |
| T15 | `src/__tests__/config.spec.js` | deleted with `config.js` | R2 | existing, removed (TEST-7: R2 removes its requirement) |

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`, `npm --prefix api run lint && npm --prefix web run lint`, `npm --prefix web run build`.

Manual checks, with the emulators, `seed:catalog`, `seed`, and no `VITE_DEMO_HOUSEHOLD_ID` in `web/.env.local`:

- R2: sign in as `demo-apartment-1@example.com`. `/rooms` lists the demo apartment's rooms.
- R3, R5–R8, R11: sign in as a new account → `/onboarding` lists Studio, the 2–3 room apartment and House. Choose House, keep the name and create → Rooms lists 11 rooms. DevTools shows the POST body with `locale` and the zone.
- R10: from Settings, "New household" opens onboarding with a back link.
- R5, R6: Tab to a template card, press Enter and then Space → the card is selected and the name field appears.
- R4: stop the API and reload `/rooms` → the error and the retry button show and the path stays. Start the API and retry → Rooms. Check at 360 px.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the page has no tick list; it creates the whole template (scope) | `onboarding-exclusions`, `onboarding-tick-list` |

TD-rooms-chores-views-1 is resolved. KI-chore-catalog-api-1 is handled on the client.

## Size

- Production code: about 290 changed lines in 9 code files. That is household store ~45, rooms/chores ~14, config.js −9, router ~15, App.vue ~30, OnboardingView ~160, Settings ~10, http ~1, `.env.example` −2. On top come the 2 locale files. New runtime dependencies: none.
- Increment budget: fits, tightly. If OnboardingView grows past about 160 lines, move the template cards into `components/TemplateCards.vue` (one more file, same lines).

## Risks

- Every protected navigation now awaits `/me` once per uid: one extra request after a reload. The answer is cached in the store by uid.
- An older household is hidden once a newer one exists (scope: a known issue until `household-invites`). task-doc-updates records it.
- The navigation shows on `/onboarding` for a user with no household. Its links lead back to onboarding through the guard. This is harmless.
- `Intl` can return an empty or non-IANA zone. The API then answers 400 on `timezone`, and the page shows `onboarding.error.create`.

## Changes since the previous version

Revision at the user's request; critique round 1 approved with four suggestions, all taken.

| Suggestion | Change |
| --- | --- |
| Card as `<button>` holds a `div` | Step 6: clickable `v-card` with `role="button"`, `tabindex`, Enter/Space handlers; a keyboard manual check |
| Name limit | Step 6: `MAX_NAME_LENGTH = 60` defined in the view, with a comment pointing to `checkName` |
| `ensureLoaded` across uids | Step 2: one-line comment on `pending` |
| Retry double click | Step 5: retry button `:loading` while the store loads |
