---
task: members-manage-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Members section in Settings (leave, remove, transfer)

## Summary

A new Members section in Settings lists the current household's members from `GET /api/households/:id`. The owner gets Remove and Make owner on other members' rows. Every member gets Leave. One confirm dialog serves all three actions. After a successful Leave, a shared `exitHousehold` drops the household from the store, re-reads the profile, resets rooms and chores, and opens Today of the remaining household (the guard sends a user with none left to onboarding). **R8 is split off** to the follow-up `removed-member-redirect`, using the fallback the scope allows (see Size). **R5 is met in its fallback form**: the heir is named only when exactly one other member exists (see Interfaces).

## Context

- `web/src/stores/invites.js`: a pattern to copy. `load()` reads `GET /households/:id` for `members` and the own role, and an `ApiError` propagates from writes.
- `web/src/components/InviteLinks.vue`, `RoomDeleteDialog.vue`: the patterns for a section with `BaseState` and retry, and for a confirm dialog with Cancel focused, `pending` and `failureMessage`.
- `web/src/components/HouseholdSwitcher.vue` `switchTo`: after a change of household, `rooms.reset()` and `chores.reset()`, then `plan.load()` on Today or a push to Today. Leave needs the same steps.
- `web/src/stores/household.js`: `ensureLoaded` does nothing once loaded, and `load()` goes through `state = "loading"`, which raises the App profile gate on failure (D84). The new action leaves `state` alone, like `select` and `updateProfile`.
- `web/src/router/index.js` `authGuard`: a loaded profile without `currentId` goes to onboarding. A navigation to the current route runs only with `force: true`.
- `AppNavigation.vue` watches `householdIds` and calls `loadHouseholds()`, so the switcher updates by itself after Leave.
- API (D199, members-manage-api): `DELETE /households/:id/members/:uid` answers 204, 403 (not owner), 404 (`Member not found`) or 409 (sole member). `PATCH /households/:id { ownerId }` answers 200 with the household. `toHousehold` exposes `members`, never `memberIds` (API-9). The heir is `memberIds.find(id => id !== uid)`, the member who joined earliest.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/members.js` | create | members of the current household: `load`, `remove`, `transfer`, `leave` (VUE-2) |
| 2 | `web/src/stores/household.js` | modify | `dropHousehold(id)`: removes the ID locally, then re-reads `GET /me` without touching `state` |
| 3 | `web/src/householdExit.js` | create | `exitHousehold(router, id)`: drop, reset rooms and chores, then Today or onboarding |
| 4 | `web/src/components/MembersSettings.vue` | create | the section: list, row actions, Leave, sole-member note (VUE-1) |
| 5 | `web/src/components/MemberActionDialog.vue` | create | one confirm dialog for remove, transfer and leave, with the error inside it |
| 6 | `web/src/views/SettingsView.vue` | modify | adds `<section data-testid="members"><MembersSettings /></section>` before Invites |
| 7 | `web/src/i18n/locales/members/{ro,en}.json` | create | the `members` namespace (VUE-5), picked up by the glob in `i18n/index.js` |

## Steps

### Step 1. Members store (`stores/members.js`)

A setup store shaped like `invites.js`, with `members` (`[{ uid, name, role }]`), `state` (`idle | loading | loaded | error`), `errorStatus` and `isOwner` (computed from the own row).

- `load()`: with no `currentId`, the state is `idle` and nothing is sent. Otherwise it reads `GET /households/:id` and sets `members = toMemberList(answer.members)`. A failure sets `error` and the status.
- `toMemberList` (module-private, pure, JS-8): `Object.entries` mapped to `{ uid, name, role }`, sorted owner first, then by `(name ?? "").localeCompare` (a name may be null, KI-auth-web-google-1; the row then shows it empty, like the assignee list in `ChoreFormDialog`).
- `remove(uid)`: `del` on the member path, then filters the row out and calls `useChoresStore().reset()`. The API moved B's chores to the pool, and the chores store keeps its list and assignee choices across visits; `reset()` sets `state` to `idle`, so the next visit reloads, as after a switch. An `ApiError` propagates and the list stays unchanged (R7).
- `transfer(uid)`: `patch` with `{ ownerId: uid }`, then takes `members` from the answer. It then calls `useInvitesStore().load()` and `useHouseholdStore().loadHouseholds()`, so the invites section and the switcher's role labels stop showing A as owner (R3).
- `leave()`: `del` on the member path with the own uid, and nothing else. The caller then runs `exitHousehold`.

```javascript
// uid is not an ID_PATTERN value: encoded, so a uid can never change the path (SEC-9).
const memberPath = (householdId, uid) =>
  `/households/${householdId}/members/${encodeURIComponent(uid)}`;

async function transfer(uid) {
  const householdId = useHouseholdStore().currentId;
  const answer = await patch(`/households/${householdId}`, { ownerId: uid });
  members.value = toMemberList(answer.members);
  // Copies in other stores (as rooms-crud-ui): the invites section and the switcher's role labels.
  await Promise.all([useInvitesStore().load(), useHouseholdStore().loadHouseholds()]);
}
```

### Step 2. `household.dropHousehold(id)`

It never rejects and leaves `state`, `loadedFor` and the App gate alone. It removes the ID first, so `currentId` falls back to the newest remaining household, as the API resolves it (D196). It then applies `GET /me`. A failed read keeps the local removal, which already matches the API's unlink.

```javascript
// After leaving (R4): the API has unlinked the profile; the local copy follows at once.
async function dropHousehold(id) {
  householdIds.value = householdIds.value.filter((known) => known !== id);
  try {
    const answer = await get("/me");
    householdIds.value = Array.isArray(answer?.householdIds) ? answer.householdIds : householdIds.value;
    chosenId.value = answer?.currentHouseholdId ?? null;
  } catch {
    // The local removal stands: currentId is the newest remaining household either way.
  }
}
```

### Step 3. `householdExit.js`

```javascript
// After the user leaves the current household: the same steps as a switch (HouseholdSwitcher).
// TODO(TD-members-manage-ui-1): also run on the API's 403 "Not a member…" (scope R8); that
// caller may already be on Today, so it adds plan.load() there and a forced replace.
export async function exitHousehold(router, householdId) {
  await useHouseholdStore().dropHousehold(householdId);
  useRoomsStore().reset();
  useChoresStore().reset();
  // The guard sends a user with no household left to onboarding.
  await router.replace({ name: "today" });
}
```

Leave starts from Settings, so a plain replace runs the guard. `HouseholdSwitcher` is not refactored to use this function: that is outside this task's budget.

### Step 4. `MembersSettings.vue`

- `onMounted(members.load)`. While loading: `BaseState type="loading"`. On error: `BaseState` with `reasonOfStatus(members.errorStatus)` and a retry button (R7), as in `InviteLinks`.
- A `v-list` with one row per member. Each row shows the name, a chip `members.role.owner` or `members.role.member`, and a `members.you` chip on the own row (R1). `data-testid="member-<uid>"`.
- On other members' rows, when `members.isOwner`: the buttons Make owner (`transfer-<uid>`) and Remove (`remove-<uid>`, `color="error"`). Both are tonal, at least 44 px (VUE-6). A member gets no row actions (R2).
- Row layout (VUE-6): a flex row with `flex-wrap`. The name and the chips sit on the first line, and the actions wrap to their own line below on a 360 px screen. From 600 px everything stays on one line, with the actions at the end.
- With `members.state === "idle"` (no current household) the section shows nothing, as `InviteLinks` does.
- Below the list: Leave (`leave`). It is `disabled` when `members.members.length === 1`, with the note `members.leave.soleNote` (R6).
- `action = ref(null)` holds `{ kind, member }`. A click sets it and opens `MemberActionDialog`. A row's action uses that row's member; Leave uses the own row.

### Step 5. `MemberActionDialog.vue`

- Props: `modelValue` and `action` (`{ kind: "remove" | "transfer" | "leave", member }`). Cancel has the focus (`@after-enter`), and `message` resets when the dialog opens, as in `RoomDeleteDialog`.
- Title, text and confirm button use `members.<kind>.title|message|confirm` with `{ name }`. The confirm button is `color="error"` for remove and leave.
- For an owner's Leave, the text comes from `leaveMessageOf` (see Interfaces).
- `confirm()`: guard on `pending`. Then:
  - remove or transfer: await the store action, then close (R2, R3);
  - leave: `const id = household.currentId; await members.leave();` inside the `try`. Then, outside the `catch`, `await exitHousehold(router, id)` (R4). After a 204 the user has left, so a failed navigation is never reported as a failed Leave.
- A failure of the request sets `message = failureMessage("members.<kind>.error", error)`, shown with `BaseState` inside the dialog. The dialog stays open and the list stays unchanged (R7).

### Step 6. Settings and translations

Add the section to `SettingsView.vue`, then the `members` keys in `ro.json` and `en.json` with the same keys. `locales.spec.js` checks that the two files match (R9).

## Interfaces and data

UI: Settings → Members.

| Action | Who | Request | Success |
| --- | --- | --- | --- |
| view list | every member | `GET /api/households/:id` | rows: owner first, then by name |
| Remove | owner, another row | `DELETE …/members/:uid` | the row disappears |
| Make owner | owner, another row | `PATCH /api/households/:id { ownerId }` | the roles swap; A's actions disappear; invites and switcher reload |
| Leave | anyone, 2+ members | `DELETE …/members/<own uid>` | `exitHousehold`: Today of the remaining household, or onboarding |

Heir text (R5, fallback): Firestore returns `members` as a protobuf map, whose key order is undefined (https://protobuf.dev/programming-guides/proto3/#maps), and `memberIds` is not exposed (API-9). So the dialog names the heir only when exactly one other member exists. Otherwise it says the ownership passes to "the member who has been in the household the longest". That holds because the heir is the first other entry of `memberIds`, and creating a household and accepting an invite both add the uid with `arrayUnion` (`addMemberInTransaction`), so the array is in join order.

```javascript
// A private computed in the dialog over members.members and the own uid; T10 covers it.
function leaveMessageOf(members, ownUid) {
  const own = members.find((m) => m.uid === ownUid);
  if (own?.role !== "owner") return { key: "members.leave.message" };
  const others = members.filter((m) => m.uid !== ownUid);
  return others.length === 1
    ? { key: "members.leave.ownerNamed", params: { name: others[0].name } }
    : { key: "members.leave.ownerLongest" };
}
```

Keys in `members`: `title`, `you`, `role.owner|member`, `loadError`, `retry`, `cancel`, `remove.{action,title,message,confirm,error}`, `transfer.{action,title,message,confirm,error}`, `leave.{action,title,message,ownerNamed,ownerLongest,confirm,error,soleNote}`.

No data model or API change, and no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/stores/__tests__/members.spec.js` | `load` lists owner first with names and roles; no request without `currentId` | R1 | new |
| T2 | same | `remove` sends `DELETE` with an encoded uid and drops the row; a rejected `del` keeps the list and rejects | R2, R7 | new |
| T3 | same | `transfer` sends `PATCH { ownerId }`, takes the answered roles and reloads invites and households | R3 | new |
| T4 | `web/src/stores/__tests__/household.spec.js` | `dropHousehold` applies `GET /me` and `currentId` changes; a failed `GET /me` still drops the ID, and `state` stays `loaded` | R4 | new cases |
| T5 | `web/src/__tests__/householdExit.spec.js` | resets rooms and chores and lands on Today; with no household left it lands on onboarding through the real `authGuard` (the store loaded through `ensureLoaded` with a mocked `GET /me`, not by setting `state`) | R4 | new |
| T6 | `web/src/components/__tests__/MembersSettings.spec.js` | owner A sees both rows with Owner and You; member B sees no Remove or Make owner | R1, R2 | new |
| T7 | same | owner confirms Remove on B: `del` called, row gone, chores store reset; a 409 or network failure shows the reason in the dialog and keeps the row | R2, R7 | new |
| T8 | same | owner confirms Make owner: B shows Owner, A's row actions disappear | R3 | new |
| T9 | same | member confirms Leave: `del` with own uid, then `exitHousehold` called with the household ID (mocked) | R4 | new |
| T10 | same | owner with one other member: the dialog names them; with two others: the "longest" text | R5 | new |
| T11 | same | sole member: Leave disabled and the note shown | R6 | new |
| T12 | `web/src/views/__tests__/SettingsView.spec.js` | the `members` section renders | R1 | new case |
| T13 | `web/src/i18n/__tests__/locales.spec.js` | the same keys in ro and en | R9 | existing |

Commands: `npm --prefix web run test:unit -- --run`, then `npm --prefix web run lint` and `npm --prefix web run build`. The API is unchanged, so `npm --prefix api test` runs once for the full test command. Manual (task-testing): two Google users on the emulators, owner and member, go through R1–R6 in Settings at 360 px and on desktop, in Romanian and English.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| TD-members-manage-ui-1: no detection of removal (scope R8). A removed member with the app open sees the "forbidden" reason on each request until the next page load re-reads the profile. `TODO` in `householdExit.js` | budget: with R8 (a hook in `http.js`, a single-flight guard, an App-level notice, and handling for the current household only) the estimate is about 360 lines in 8 files | `removed-member-redirect` (reuses `exitHousehold`) |

## Size

- Production code: about 310 changed lines in 6 files (store 72, `dropHousehold` 20, `householdExit.js` 18, `MembersSettings.vue` 105, `MemberActionDialog.vue` 90, Settings 5), plus about 35 lines of translations per language. New runtime dependencies: none.
- Increment budget: fits "about 300" at its upper edge, like invites-ui (320). With R8 it would not fit (about 360 lines, 8 files), so R8 is split off, as the scope foresees.

## Risks

- Leave succeeds but `GET /me` fails: the local drop still applies, and `currentId` falls back the same way the API does (D196). Covered by T4.
- Late responses after Leave from the old household (for example the Invites section) may show an error briefly before the navigation. This is accepted: the page is replaced right away.
- The owner removes a member who left meanwhile (404) or the owner role changed (403): the error shows in the dialog and the list stays (R7). Retry reloads the list.
- `transfer` leaves the old owner's invites in place, as the scope's out-of-scope list allows (KI-members-manage-api-3).

## Changes since the previous version

None (version 1).
