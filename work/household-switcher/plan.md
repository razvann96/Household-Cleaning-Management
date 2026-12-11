---
task: household-switcher
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Household switcher

## Summary

The profile gets an optional `currentHouseholdId`. `toProfile` resolves it by R4 (the stored choice while it is still in `householdIds`, else the last ID, D83), so `GET /api/me` and the digest use the same rule. `PATCH /api/me` sets it after a membership check inside the transaction. Linking a household (create or join) also makes it current. The new `GET /api/households` lists names and roles. On the web, a `HouseholdSwitcher` select (2+ households) sits in the desktop drawer and in an app-bar extension row on phones (user's choice). It saves the choice, resets rooms and chores, and opens Today. On the join page, Open Today uses accept, then the switch.

## Context

- `api/src/db/users.js`: `toProfile` explicit pick; `updateProfile` transaction returns profile or `null`; `linkHouseholdInTransaction` is used by `createHousehold` and `acceptInvite`.
- `api/src/db/households.js`: `getMemberHousehold` (one read); `getAll` pattern with an empty guard in `users.js`.
- `api/src/routes/households.js`: `POST /` already runs without `requireMember`; `userStore` is injected.
- `api/src/digest/run.js:30`: `profile.householdIds?.at(-1)` (D83).
- `api/src/db/invites.js:120-128`: the preview has no `householdId`; accept answers `{ householdId }` without a write for a member (D129).
- `web/src/stores/household.js`: `currentId` = last of `householdIds`; imports no other store (ARCHITECTURE).
- `web/src/stores/plan.js`, `history.js`, `calendar.js`, `invites.js`: `load()` goes through `loading` on every visit, so they need no reset; rooms and chores have `reset()` (used by Join and Onboarding).
- `web/src/views/TodayView.vue:37`: `onMounted(() => plan.load())`; pushing to the route already shown mounts nothing.
- `web/src/livePlan.js`: watches `household.currentId`; listeners follow the switch.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/users.js` | modify | `currentHouseholdId` in `parsePatchMeBody` (R3) |
| 2 | `api/src/db/users.js` | modify | resolve in `toProfile` (R4); membership check in `updateProfile` (R3); `linkHouseholdInTransaction` sets current (R6, R10) |
| 3 | `api/src/db/households.js` | modify | `listMemberHouseholds(uid, ids)` (R1, R2) |
| 4 | `api/src/routes/households.js` | modify | `GET /` (R1, R2) |
| 5 | `api/src/routes/me.js` | modify | map `updateProfile`'s new result: 404, 403, 200 (R3) |
| 6 | `api/src/digest/run.js` | modify | use `profile.currentHouseholdId` (R5) |
| 7 | `web/src/stores/household.js` | modify | `chosenId`, `currentId` by R4, `households`, `loadHouseholds()`, `select(id)`; `create`/`join` set the choice (R6–R10) |
| 8 | `web/src/components/HouseholdSwitcher.vue` | create | the select, the switch sequence, the error snackbar (R7–R9) |
| 9 | `web/src/components/AppNavigation.vue` | modify | the switcher in the drawer and in the app bar's `extension` slot (R7) |
| 10 | `web/src/views/JoinView.vue` | modify | Open Today: accept, then select, reset, Today (R10) |
| 11 | `web/src/i18n/locales/nav/{ro,en}.json` | modify | `nav.household.*` (R11) |

## Steps

### Step 1. Validation (R3)

In `parsePatchMeBody`, add `currentHouseholdId: currentHouseholdId === undefined ? {} : checkHouseholdId(currentHouseholdId)`. `checkHouseholdId` accepts a string that matches `ID_PATTERN` (import from `../db/firestore.js`, as `validation/chores.js` does). Otherwise the error is `"Give the ID of one of your households"`. A non-string or malformed ID answers 400 before any read (SEC-9, API-5). The empty-body message becomes `"Give timeBudget, locale, digestTime, away, quietHours, theme or currentHouseholdId"`; no test asserts it.

### Step 2. User store (R3, R4, R6)

`toProfile` also destructures `currentHouseholdId` and adds it, resolved, when there is one:

```js
// The current household (R4): the stored choice while the profile still lists it, else the
// newest (D83). Absent without households. The digest and GET /me share this one rule.
const current = householdIds?.includes(currentHouseholdId)
  ? currentHouseholdId
  : householdIds?.at(-1);
// ...in the returned object:
...(current && { currentHouseholdId: current }),
```

`updateProfile` checks membership on the snapshot it already reads, so check and write are one transaction (DATA-5). Its result becomes `null` (no profile), `{ notMember: true }` (nothing written) or `{ profile }`:

```js
const snapshot = await tx.get(ref);
if (!snapshot.exists) {
  return null;
}
const { currentHouseholdId } = changes;
// Only a household of the profile; a stale membership is filtered where households are read (R2).
if (currentHouseholdId !== undefined &&
    !(snapshot.get("householdIds") ?? []).includes(currentHouseholdId)) {
  return { notMember: true };
}
// ...existing writes...
return { profile: toProfile(uid, { ...snapshot.data(), ...changes }) };
```

`linkHouseholdInTransaction` adds `currentHouseholdId: householdId` to the same `tx.update`. A created household and a newly joined one become current (R6). A member's accept never calls it (D129), so nothing changes for them.

### Step 3. `me.js` (R3)

The order is validation 400, then 404 (no profile), then 403 `{ error: "Not a member of this household" }` (the same text as `requireMember`), then 200 with `result.profile`.

### Step 4. Household list (R1, R2)

In the household store:

```js
// The caller's households in householdIds order; missing ones and ones that no longer list the
// caller are skipped (R2). Explicit pick: no members map, no memberIds (API-9).
async listMemberHouseholds(uid, householdIds) {
  if (householdIds.length === 0) {
    return []; // getAll needs at least one reference
  }
  const snapshots = await getDb(projectId).getAll(...householdIds.map(household));
  return snapshots
    .filter((s) => s.exists && (s.get("memberIds") ?? []).includes(uid))
    .map((s) => ({ id: s.id, name: s.get("name"), role: s.get("members")[uid].role }));
},
```

`getAll` keeps the request order. The route `router.get("/", …)` sits next to `POST /`, with no `:householdId`, so `requireMember` does not run. It reads `userStore.getProfile(uid)`, answers 404 `"Profile not found"` without a profile (as `GET /me`), else 200 with the list. Only IDs from the caller's own profile are read (SEC-5).

### Step 5. Digest (R5)

`const householdId = profile.currentHouseholdId; // R4, resolved in toProfile`. The existing membership check stays, and the ARCHITECTURE row changes in task-doc-updates.

### Step 6. Web household store (R4, R6, R8–R10)

- `chosenId = ref(null)`, set in `load()` from `answer.currentHouseholdId ?? null` and cleared on a load error.
- `currentId = computed(() => householdIds.value.includes(chosenId.value) ? chosenId.value : householdIds.value.at(-1) ?? null)` mirrors R4. Existing specs that set only `householdIds` keep passing.
- `create`: after the append, `chosenId.value = household.id` (the API wrote the same, R6).
- `join`: sets `chosenId` only when the ID was appended, as the API's link does (D177 unchanged).
- `households = ref([])` and `loadHouseholds()`: `GET /households`. A failure sets `[]` and never rejects, so the switcher stays hidden until the next load.
- `select(id)`: `const answer = await patch("/me", { currentHouseholdId: id })`, then `chosenId.value = answer.currentHouseholdId`. An `ApiError` propagates and nothing changes (R9). `profile` and `state` are left alone (D84).

### Step 7. `HouseholdSwitcher.vue` (R7–R9)

- `watch(() => household.householdIds, (ids) => ids.length >= 2 && household.loadHouseholds(), { immediate: true })`. The list reloads after a create or join.
- Rendered only when `household.households.length >= 2` (R7).
- `v-select` with `:items` of `{ value: id, title: \`${name} · ${t(\`nav.household.${role}\`)}\` }`, `:model-value="household.currentId"` (controlled, so a failed switch keeps A shown), `:label="t('nav.household.label')"`, `:disabled="pending"`, `density="compact"`, `hide-details` and `data-testid="household-switcher"`.
- On change, `switchTo(id)`: return if pending or `id === currentId`. Otherwise `await household.select(id)`, `rooms.reset()`, `chores.reset()`. Then, if `route.name === "today"`, `await plan.load()`, because a push to the same route mounts nothing; otherwise `await router.push({ name: "today" })` (R8). Plan, history, calendar and invites load on every visit and need no reset. On a failure, `message = failureMessage("nav.household.switchError", error)` and a `v-snackbar color="error"` with `data-testid="household-switch-error"` shows `t(key)` and `t(reason)` (R9, VUE-5).

### Step 8. `AppNavigation.vue` (R7)

- Phone: a `<template v-if="showSwitcher" #extension>` on `v-app-bar` holds `<HouseholdSwitcher class="px-3" />`. `showSwitcher` = `household.householdIds.length >= 2`, so no empty row shows for one household. While the names load, the row stays empty.
- Desktop: `<HouseholdSwitcher class="pa-3" />` in the drawer's `#prepend` slot.

### Step 9. `JoinView.vue` (R10)

`openToday` (alreadyMember) becomes async and pending-guarded: `const id = await household.join(token)` (accept, no write for a member, D129), `await household.select(id)`, `rooms.reset()`, `chores.reset()`, `router.push({ name: "today" })`. A failure sets `message = messageOf(error, "invites.join.joinError")`, so 404 and 410 show the link's own message. The "go Today" button for a final message keeps plain navigation. `enter()` needs no change: the link sets current, and `join` mirrors it.

### Step 10. Messages (R11)

`nav.household`: `label` ("Household" / "Gospodărie"), `owner` ("Owner" / "Proprietar"), `member` ("Member" / "Membru"), `switchError` ("Could not switch the household." / "Nu am putut schimba gospodăria."). The existing `locales.spec.js` checks key parity.

## Interfaces and data

- `GET /api/households` → 200 `[{ id, name, role: "owner" | "member" }]` in `householdIds` order; 401; 404 without a profile.
- `PATCH /api/me` accepts `currentHouseholdId` (string, `ID_PATTERN`). The answer is 400 (shape), 404 (no profile), 403 (not in `householdIds`, nothing written) or 200 with the profile.
- `GET /api/me` (and every `toProfile` answer) adds `currentHouseholdId`, resolved by R4, absent without households.
- Firestore `users/{uid}.currentHouseholdId`: optional string. There is no migration, and the seed stays valid. Firestore rules need no change (Admin SDK only, SEC-12).
- UI: a select in the drawer (desktop) or the app-bar extension (phone), for 2+ households. New dependencies: none.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/households.test.js` | a member of two households gets both with names and roles in order; a third household is absent | R1 | new |
| T2 | `api/test/households.test.js` | a profile ID of a deleted household and one that does not list the caller are skipped, 200 | R2 | new |
| T3 | `api/test/me.test.js` | PATCH with an own household → GET returns it; a non-string → 400; another user's household → 403, and the stored value is unchanged | R3 | new |
| T4 | `api/test/me.test.js` | a stored `currentHouseholdId` that is no longer in `householdIds` resolves to the last ID | R4 | new |
| T5 | `api/test/digest-run.test.js` | a member whose stored current is their older household gets that household's plan | R5 | new |
| T6 | `api/test/households-write.test.js` | starting with current = A, creating B makes `GET /me` answer B | R6 | new |
| T7 | `web/src/stores/__tests__/household.spec.js` | `select` sets `currentId` only after success; a rejected PATCH keeps it; `currentId` falls back for a stale choice | R4, R8, R9 | new |
| T8 | `web/src/components/__tests__/HouseholdSwitcher.spec.js` | hidden with one household; lists two with roles and marks the current one | R7 | new |
| T9 | `HouseholdSwitcher.spec.js` | from Rooms: picking B PATCHes, resets rooms and chores, routes to Today | R8 | new |
| T10 | `HouseholdSwitcher.spec.js` | on Today: picking B calls `plan.load()` again | R8 | new |
| T11 | `HouseholdSwitcher.spec.js` | a failed PATCH keeps A selected and shows the translated error | R9 | new |
| T12 | `web/src/views/__tests__/JoinView.spec.js` | Open Today posts accept, then PATCHes B, and routes to Today; replaces "without a request" | R10 | existing, modified |

Run again: the whole `test` command. `me.test.js`, `me-export.test.js`, `invites-api.test.js` and `households-write.test.js` assert profile fields; an empty `householdIds` adds no new field, so the `PUT` deepEqual holds. R11: `locales.spec.js` (existing).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build`. One manual check in task-testing: at 360px with two households, the app-bar row shows the select and the bar's controls still fit (VUE-6).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: about 205 changed lines in 10 code files (validation ~10, `db/users.js` ~20, `db/households.js` ~18, `routes/households.js` ~12, `me.js` ~6, `run.js` ~2, store ~35, switcher ~75, navigation ~10, join ~17), plus the two translation files (~12 lines of data). New runtime dependencies: none.
- Increment budget: fits at the 10-file limit, counting translation files as data, as in `auth-web-google` and `rooms-chores-views`. If development needs another code file, split R5 off into `digest-current-household` rather than add it.

## Risks

- A household that removes a member but stays in their `householdIds` (only possible after `members-manage-api`) could still be chosen. The list (R2) and `requireMember` still guard every read, and that task must unlink both fields.
- The app-bar extension adds 48px on phones for multi-household members only. The 360px check above covers it.
- Two tabs switching at once: last write wins; each tab shows its own choice until a reload. This is acceptable and recorded in KNOWN_ISSUES by task-doc-updates.

## Changes since the previous version

—
