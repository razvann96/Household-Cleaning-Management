---
task: removed-member-redirect
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Detect a member removed while the app is open

## Summary

`http.js` gets an error-listener hook (`onApiError`). The listener is registered by `App.vue` through `watchRemoval` in `householdExit.js`. When the API answers the membership 403 for the current household, it runs one exit at a time (`exitRemoved`): the existing `exitHousehold` (D202), now with a forced replace and a plan reload on Today, plus a notice flag in the household store. `App.vue` shows that notice in a snackbar. The Leave dialog treats a 403 or 404 on the user's own Leave as "already removed" and joins the same exit. The plan also closes TD-members-manage-ui-1, -F1 and -F2.

## Context

- `web/src/api/http.js`: `send()` builds every `ApiError` (also for `getBlob`); it imports no store (cycle comment), so the hook takes plain listeners.
- `web/src/householdExit.js`: `exitHousehold(router, id)` runs `dropHousehold` (removes the ID locally and synchronously, then `GET /me`, never rejects), resets rooms and chores, then a plain `router.replace({ name: "today" })`. A plain replace to the route already shown skips the guard and remounts nothing (R2 and R7 from Today).
- `web/src/stores/plan.js`: `load()` fails with status null when `currentId` is null; `HouseholdSwitcher.vue` calls `plan.load()` itself when already on Today.
- `web/src/components/MemberActionDialog.vue`: Leave is here, not in `MembersSettings.vue`. `confirm()` shows `members.leave.error` for every failure.
- API: `router.param("householdId", requireMember)` runs before `DELETE /households/:id/members/:memberId`, so **a removed member's own Leave answers 403 "Not a member of this household"**. The 404 "Member not found" only happens in a race between that check and the transaction. Both are handled (R4 as scoped, plus the common 403). `PATCH /me` answers the same 403 text for an unknown `currentHouseholdId`; its path is `/me`, so the exit ignores it (R5).
- `web/src/i18n/__tests__/locales.spec.js` already checks that ro and en have the same keys (R8).
- `docs/TECH_DEBT.md`: TD-members-manage-ui-1 (this task), -F1 (Romanian wording) and -F2 (failed-Leave test) name this task as their target.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/api/http.js` | modify | `onApiError(listener)` returns an unsubscribe function; `send()` calls the listeners before it throws |
| 2 | `web/src/householdExit.js` | modify | forced replace + plan reload in `exitHousehold`; new `exitRemoved`, `watchRemoval`; remove the TODO |
| 3 | `web/src/stores/household.js` | modify | `removedNotice` flag with `showRemovedNotice()` / `clearRemovedNotice()` (VUE-2) |
| 4 | `web/src/App.vue` | modify | registers `watchRemoval(router)` (unsubscribe on unmount); snackbar for the notice |
| 5 | `web/src/components/MemberActionDialog.vue` | modify | own Leave 403/404 → close and `exitRemoved`, no error |
| 6 | `web/src/i18n/locales/members/en.json` | modify | `members.removedNotice` |
| 7 | `web/src/i18n/locales/members/ro.json` | modify | `members.removedNotice`; gender-neutral wording (TD-F1) |

## Steps

### Step 1. The error hook in `http.js` (VUE-3)

A module-level `Set` of listeners. In `send()`, once the `ApiError` of an answer with `!response.ok` is built, call each listener with `(error, path)` and then throw that same error. Network failures (status 0) are not passed to the listeners. A listener's return value is ignored and it is never awaited, so the error a caller sees does not change and is not delayed.

```javascript
const errorListeners = new Set();
// App-level reactions to an error answer (removed-member-redirect); listeners, not store imports,
// keep this module free of cycles. Returns the unsubscribe function.
export function onApiError(listener) {
  errorListeners.add(listener);
  return () => errorListeners.delete(listener);
}
// in send(), replacing the bare throw:
const error = new ApiError(response.status, payload?.error ?? `Request failed with status ${response.status}`, fields);
errorListeners.forEach((listener) => listener(error, path));
throw error;
```

### Step 2. The notice flag in the household store

Add `const removedNotice = ref(false)` with the actions `showRemovedNotice()` (sets it to true) and `clearRemovedNotice()` (sets it to false), and return all three. `forget()` and `state` are unchanged.

### Step 3. `householdExit.js`

1. `exitHousehold`: note `onToday = router.currentRoute.value.name === "today"` before the replace. Replace with `{ name: "today", force: true }`: the guard now runs even from Today, so R2 still reaches onboarding. After the replace, if the route is still `today` and `currentId` is set, `await usePlanStore().load()` (R7). A forced replace does not remount `TodayView`, so its `onMounted` load does not run again. Leave from Settings behaves as before.
2. Add `exitRemoved` and `watchRemoval`, and remove the TODO:

```javascript
export const NOT_MEMBER = "Not a member of this household"; // the API's text (api/src/routes/households.js)
let exiting = null; // the running exit: concurrent 403s join it (R6)

// The user was removed from the current household: one exit and one notice at a time (R1–R3, R6).
export function exitRemoved(router, householdId) {
  exiting ??= (async () => {
    useHouseholdStore().showRemovedNotice();
    await exitHousehold(router, householdId);
  })().finally(() => {
    exiting = null;
  });
  return exiting;
}

// Only the membership 403 for the current household: a role 403 or another household's 403
// (including PATCH /me, path "/me") keeps the page's own error (R5).
export function watchRemoval(router) {
  return onApiError((error, path) => {
    const id = useHouseholdStore().currentId;
    const base = `/households/${id}`;
    const forCurrent = path === base || path.startsWith(`${base}/`);
    if (id && error.status === 403 && error.message === NOT_MEMBER && forCurrent) {
      exitRemoved(router, id).catch(() => {}); // never rejects in practice; no unhandled rejection
    }
  });
}
```

`exiting` is keyed on the running exit, not on `currentId`. `dropHousehold` removes the ID synchronously, so 403s that arrive later no longer match the current household, and the dialog (Step 5) joins the running exit.

### Step 4. `App.vue`

- `const stopRemovalWatch = watchRemoval(router);` and `onUnmounted(stopRemovalWatch)`, next to the existing `afterEach` cleanup.
- After `<UpdateSnackbar />`, add a snackbar outside `v-main`, so it shows on any landing page, onboarding included (R3):

```html
<v-snackbar
  :model-value="household.removedNotice"
  data-testid="removed-notice"
  @update:model-value="(open) => open || household.clearRemovedNotice()"
>
  {{ t("members.removedNotice") }}
</v-snackbar>
```

### Step 5. `MemberActionDialog.vue` (R4)

Import `exitRemoved` (not `NOT_MEMBER`). An own Leave can answer 403 only for membership: "Only the owner…" needs `by ≠ uid`. So in `catch`, for `current === "leave"` with `error.status` 403 or 404: `close()`, `await exitRemoved(router, householdId)`, `return`. No error message is shown, and if the hook has already started the exit, this call joins it. Every other failure keeps today's path (the message, and the dialog stays open). `pending` is reset in the existing `finally`.

### Step 6. Texts (R8, TD-members-manage-ui-F1)

- `members.removedNotice`: en "You are no longer part of the household you were viewing."; ro "Nu mai faci parte din gospodăria pe care o vedeai." (gender-neutral).
- ro, as proposed in TD-F1: `remove.label` "Elimină membrul {name}", `remove.title` "Elimini membrul {name}?", `transfer.action` and `transfer.confirm` "Predă proprietatea", `transfer.label` "Predă proprietatea lui {name}", `transfer.title` "Predai proprietatea lui {name}?". A grep showed that no test or e2e file uses the old Romanian strings.

## Interfaces and data

- `http.js`: new export `onApiError(listener: (error: ApiError, path: string) => void): () => void`.
- `householdExit.js`: new exports `NOT_MEMBER`, `exitRemoved(router, householdId): Promise<void>` and `watchRemoval(router): () => void`.
- Household store: `removedNotice`, `showRemovedNotice()`, `clearRemovedNotice()`.
- UI: an app-level snackbar `removed-notice`; the Leave dialog no longer shows an error for a removed member.
- No API, data model, configuration or dependency change. New decision for task-doc-updates: the error-listener hook in `http.js` and the removal exit (it extends D202).

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/api/__tests__/http.spec.js` | an error answer calls a registered listener with the `ApiError` and the path, then rejects with that same error; after the unsubscribe it is not called | R1 | new |
| T2 | `web/src/__tests__/householdExit.spec.js` | `onApiError` is mocked to capture the listener. With households [h1, h2] and current h2, a 403 `NOT_MEMBER` for `/households/h2/rooms` leads to Today of h1 with `removedNotice` true | R1, R3 | new |
| T3 | same | with [h1] only, the same 403 leads to onboarding with the notice | R2 | new |
| T4 | same | "Only the household owner can do this" 403 for h2, `NOT_MEMBER` for `/households/h9/…` and for `/me`, and `NOT_MEMBER` for `/households/h20/…` while h2 is current (prefix check): no `GET /me`, the route is unchanged | R5 | new |
| T5 | same | three listener calls in one tick: one `GET /me` after setup, one `router.replace`, `showRemovedNotice` called once | R6 | new |
| T6 | same | on Today, an exit to h1 calls `plan.load` (spied) once, after `currentId` became h1 | R7 | new |
| T7 | `web/src/components/__tests__/MembersSettings.spec.js` | Leave answering 404, and Leave answering 403, closes the dialog without an error and calls `exitRemoved(…, "h1")`; the module mock at line 27 gains `exitRemoved` | R4 | new |
| T8 | same | Leave answering 500 shows the reason in the dialog; neither `exitHousehold` nor `exitRemoved` is called | TD-F2 | new |
| T9 | `web/src/__tests__/App.spec.js` | with `household.showRemovedNotice()` the snackbar shows the Romanian text, and the English text after switching language | R3, R8 | new |
| T10 | `web/src/__tests__/householdExit.spec.js`, `i18n/__tests__/locales.spec.js` | the existing exit tests (Settings → Today, → onboarding) and the ro/en key parity still pass | R8, TEST-7 | existing |

Commands: test `npm --prefix api test && npm --prefix web run test:unit -- --run`; lint `npm --prefix api run lint && npm --prefix web run lint`; build `npm --prefix web run build`. Manual check (task-testing; emulators, two browsers, A owner and B member of H, B also in H2): A removes B while B is on Today of H, then B adds or opens anything, and B lands on Today of H2 with the notice. Then B, with only H, is removed while on Settings, presses Leave, and lands on onboarding with the notice. Live, a removed member's Leave answers 403, so the 404 branch is checked by unit tests only (T7).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | TD-members-manage-ui-1, -F1 and -F2 are closed by this task | — |

## Size

- Production code: about 85 changed lines in 7 files (http.js ~12, householdExit.js ~35, household.js ~8, App.vue ~12, MemberActionDialog.vue ~8, two locale files ~10); no new runtime dependency.
- Increment budget: fits.

## Risks

- The hook is on the error path of every request: a listener that throws would replace the caller's error. Mitigation: the only listener does synchronous checks and catches its promise. T1 checks that the same error still reaches the caller.
- The match depends on the API's message text (VUE-5 says messages are for developers). Mitigation: one constant, `NOT_MEMBER`, with a comment naming the API source; status, text and path must all match.
- The forced replace in `exitHousehold` also changes Leave. Mitigation: T10 (the existing tests) and T6.
- The Firestore listeners on Today get a permission-denied error after the removal: out of scope (scope); the exit moves them to the new `currentId`.

## Changes since the previous version

-
