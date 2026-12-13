---
task: account-data-ui
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Your data in Settings (export download, account delete, former member)

## Summary

A new `AccountDataSettings.vue` section in Settings downloads `GET /api/me/export` (Blob + `<a download>`, or the share sheet in an iOS home-screen app) and deletes the account through a dialog: Google popup first, then `DELETE /api/me`, then a local sign-out to sign-in with an "account deleted" notice. The auth store gets `deleteAccount()` and an `accountDeleted` flag; `http.js` a `getFile()`; `push.js` a local-only unsubscribe. History names an anonymized author "Former member". No API change.

## Context

- `web/src/stores/auth.js`: `leaving` keeps the listener and `endSession()` from flagging `sessionEnded` (D204); `signOut()` calls `forgetThisDevice()` (push DELETE), which R8 must skip.
- `web/src/api/http.js`: `send()` returns the ok `Response` or throws `ApiError`; `getBlob()` drops the headers.
- `api/src/routes/me.js`: export answers `res.attachment("household-cleaning-export-<UTC day>.json")` → `Content-Disposition: attachment; filename="…"`, `Cache-Control: no-store`; `DELETE /` → 204, 403 when `auth_time` > 5 min (D207); the server deletes the push subscriptions with the profile (`users.js` `recursiveDelete`).
- `web/src/push.js`: `pushRegistration()` + `getSubscription()` lookup, reused for the local unsubscribe.
- `web/src/views/SignInView.vue`: `POPUP_ERRORS` and the `sessionEnded` alert; the new notice sits beside it.
- `web/src/components/MemberActionDialog.vue`: the dialog pattern (Cancel focused on open, `BaseState` error, red confirm, `pending`).
- `web/src/stores/install.js`: `navigator.standalone === true` is the iOS home-screen signal; the store does not expose it, so the helper reads it itself (no `install.js` change).
- `web/src/householdExit.js` `watchRemoval`: reacts only to a 403 "Not a member" on `/households/<current>`; Settings sends no such request during the delete (see Risks).
- `docs/TECH_DEBT.md` TD-account-delete-api-1 (no code marker): closed by R9; task-doc-updates records it.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/AccountDataSettings.vue` | create | the "Your data" section: Download, Delete account, the delete dialog (inline: VUE-1, one feature) |
| 2 | `web/src/accountExport.js` | create | pure file name helper, save through `<a download>` or the share sheet |
| 3 | `web/src/stores/auth.js` | modify | `deleteAccount()`, `accountDeleted`, exported `POPUP_ERRORS` |
| 4 | `web/src/api/http.js` | modify | `getFile(path)` → `{ blob, disposition }` |
| 5 | `web/src/push.js` | modify | `unsubscribeThisDevice()` (local only, never rejects), shared lookup with `forgetThisDevice` |
| 6 | `web/src/views/SettingsView.vue` | modify | mount the section before System status |
| 7 | `web/src/views/SignInView.vue` | modify | the account-deleted notice; import `POPUP_ERRORS` from the store |
| 8 | `web/src/components/HistoryRow.vue` | modify | `by.name ?? t("account.formerMember")` |
| 9 | `web/src/i18n/locales/account/en.json` | create | English texts |
| 10 | `web/src/i18n/locales/account/ro.json` | create | Romanian texts |

## Steps

### Step 1. `http.js`: `getFile`

Add next to `getBlob`: `export const getFile = async (path) => { const response = await send("GET", path, { headers: { Accept: "application/json" } }); return { blob: await response.blob(), disposition: response.headers.get("content-disposition") }; }`. The blob keeps the answer's bytes (R2); errors stay `ApiError` (API-4). Same origin, so the header is readable (SEC-8).

### Step 2. `push.js`: local unsubscribe

Extract `async function thisDeviceSubscription()` (registration → `getSubscription().catch(() => null)`, `null` when none) and use it in `forgetThisDevice`. Add `export async function unsubscribeThisDevice()`: `await (await thisDeviceSubscription())?.unsubscribe().catch(() => {})`; no API call (the server already deleted the copy). Never rejects.

### Step 3. `accountExport.js`

- `exportFileName(disposition, today = new Date())`: `/filename="([^"]+)"/` on the header; else `household-cleaning-export-<YYYY-MM-DD>.json` from the local date (`getFullYear`, `getMonth() + 1`, `getDate()`, `padStart(2, "0")`).
- `saveExport(blob, name)` and `shareFile(file)`: result `{ result: "saved" | "cancelled" | "tap", file? }`. `shareFile` awaits `navigator.share({ files: [file] })` → `saved`; `AbortError` → `cancelled` (no error, R3); `NotAllowedError` (no user activation left after the fetch) → `tap` with the file; other errors are rethrown.

```js
const REVOKE_DELAY_MS = 10_000; // a revoke right after click() can cancel the download

// The iOS home-screen app ignores <a download> (WebKit 275288): the share sheet instead (R3).
export async function saveExport(blob, name) {
  if (navigator.standalone === true) {
    const file = new File([blob], name, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
      return shareFile(file);
    }
  }
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
  return { result: "saved" };
}
```

### Step 4. `stores/auth.js`: `deleteAccount` and `accountDeleted`

- `export const POPUP_ERRORS = [...]` (moved from `SignInView.vue`).
- `const accountDeleted = ref(false)`; the listener clears it with `sessionEnded` when a user signs in; return it and `deleteAccount`.
- Import `reauthenticateWithPopup` (firebase/auth), `del` (http.js), `unsubscribeThisDevice` (push.js).

```js
// The popup is the first statement: a popup opened after an await is blocked (R6). Rejects with
// the Firebase or API error and leaves the member signed in (R7); after the 204 it never rejects.
async function deleteAccount() {
  const popup = reauthenticateWithPopup(getAppAuth().currentUser, new GoogleAuthProvider());
  await popup; // the SDK stores the fresh token: the DELETE carries a new auth_time
  leaving = true; // a 401 or the listener in the window shows no session-ended notice (R8)
  try {
    await del("/me");
  } catch (error) {
    leaving = false;
    throw error;
  }
  accountDeleted.value = true; // before `user`, so watchers see it (as sessionEnded)
  user.value = null;
  try {
    await unsubscribeThisDevice(); // local only: the API deleted the server copy (R8)
    await firebaseSignOut(getAppAuth());
  } catch {
    // the Auth user is gone; the store is signed out
  } finally {
    leaving = false;
  }
}
```

### Step 5. `AccountDataSettings.vue`

- Heading `account.title`; buttons Download (`data-testid="export-download"`, `:loading="downloading"`) and Delete account (`color="error"`, `data-testid="account-delete"`), min-height 44 (VUE-6).
- `download()`: guard `downloading`; `const { blob, disposition } = await getFile("/me/export")`; `const outcome = await saveExport(blob, exportFileName(disposition))`; `"tap"` keeps `outcome.file` in `shareLater` and shows a "Save the file" button that calls `shareFile(shareLater)` as its first statement (then clears it, same error handling). Catch: `downloadReason = reasonOf(error)`; shown as `BaseState` error `account.export.error` + reason (R4); `finally` re-enables. Used in both the section and the dialog.
- Dialog (`v-dialog` max-width 480, Cancel focused on `after-enter`, as `MemberActionDialog`): title, `account.delete.rules` paragraphs (R5), error `BaseState`, actions Cancel / Download your data / red Delete account (`data-testid="confirm-account-delete"`, `:loading="deleting"`). Opening clears the error.
- `confirmDelete()` (not `async` before the call):

```js
function confirmDelete() {
  if (deleting.value) return;
  deleting.value = true;
  deleteMessage.value = null;
  auth
    .deleteAccount() // opens the popup synchronously (R6)
    .then(() => router.replace({ name: "sign-in" })) // no redirect: the account is gone (R8)
    .catch((error) => {
      deleteMessage.value = deleteFailure(error); // the dialog stays; the button works again (R7)
    })
    .finally(() => {
      deleting.value = false;
    });
}
```

- `deleteFailure(error)`: `{ key: "account.delete.error", reason }` with reason `auth.error.popup` for `POPUP_ERRORS`, `account.delete.mismatch` for `auth/user-mismatch`, else `reasonOf(error)` (ApiError status, other Firebase errors → `errors.server`). Only translated keys (VUE-5).

### Step 6. Pages

- `SettingsView.vue`: import and add `<section class="mb-6" data-testid="account-data"><AccountDataSettings /></section>` after the app section, before `system-status` (R1).
- `SignInView.vue`: import `POPUP_ERRORS` from the store; an info `v-alert` `data-testid="account-deleted"` with `t("account.deleted")` when `auth.accountDeleted` (the `sessionEnded` one stays false, Step 4).
- `HistoryRow.vue`: `by.name ?? t("account.formerMember")` (R9).

### Step 7. Locales

`account/{en,ro}.json`, one top-level `account` key: `title`, `export.download`, `export.saveFile`, `export.error`, `delete.button`, `delete.title`, `delete.rules` (four sentences: sole-member households deleted with photos; in shared ones you leave, ownership passes on, chores to the pool, completions stay as "Former member"; cannot be undone; download first), `delete.cancel`, `delete.confirm`, `delete.error`, `delete.mismatch`, `deleted`, `formerMember`. RO: "Datele tale", "Descarcă datele tale", "Șterge contul", "Contul tău a fost șters", "Fost membru". `locales.spec.js` checks the key parity.

## Interfaces and data

- UI: Settings → "Your data" / "Datele tale": Download your data, Delete account → dialog (Cancel, Download your data, Delete account) → Google popup → sign-in page with "Your account was deleted".
- `http.js`: `getFile(path): Promise<{ blob: Blob, disposition: string | null }>`.
- `push.js`: `unsubscribeThisDevice(): Promise<void>`, never rejects.
- `accountExport.js`: `exportFileName(disposition, today?)`, `saveExport(blob, name)`, `shareFile(file)` → `{ result, file? }`.
- Decision beyond the scope's list: a "Save the file" button after a `tap` result, the mitigation for the activation risk (Risks); it reuses R3's share path.
- Auth store: `deleteAccount(): Promise<void>`, `accountDeleted` ref, exported `POPUP_ERRORS`.
- No API, data model or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/components/__tests__/AccountDataSettings.spec.js` | RO and EN: heading and both buttons render | R1 | new |
| T2 | `web/src/__tests__/accountExport.spec.js` | `exportFileName` from the header and the dated fallback; `saveExport` creates `<a download>` with the name and the blob URL and revokes it after the timer (fake timers) | R2 | new |
| T3 | `web/src/__tests__/accountExport.spec.js` | `navigator.standalone` + `canShare` true: `share` gets one file with the name; `AbortError` → `cancelled`, `NotAllowedError` → `tap` | R3 | new |
| T4 | `AccountDataSettings.spec.js` | `getFile` rejects with `ApiError(500)`: error text shown, button enabled again | R4 | new |
| T5 | `AccountDataSettings.spec.js` | dialog shows the rules text, Cancel, Download and Delete account | R5 | new |
| T6 | `web/src/stores/__tests__/auth.spec.js` | `deleteAccount()` not awaited: `reauthenticateWithPopup` already called, `del` not yet; after it resolves `del("/me")` called once | R6 | existing file |
| T7 | `auth.spec.js` | popup rejects `auth/popup-closed-by-user`: no `del`, user kept, rejects | R7 | existing file |
| T8 | `AccountDataSettings.spec.js` | `deleteAccount` rejects `auth/user-mismatch`: dialog open with the mismatch reason, confirm enabled | R7 | new |
| T9 | `auth.spec.js` | after a 204: `user` null, `accountDeleted` true, `sessionEnded` false (also after the listener reports null), `forgetThisDevice` not called, `unsubscribeThisDevice` called; `endSession()` while `del` is pending leaves `sessionEnded` false | R8 | existing file |
| T10 | `AccountDataSettings.spec.js` | `deleteAccount` resolves: route is `sign-in` | R8 | new |
| T11 | `web/src/views/__tests__/SignInView.spec.js` | `accountDeleted` true: `account-deleted` shown, `session-ended` not | R8 | existing file |
| T12 | `web/src/components/__tests__/HistoryRow.spec.js` | `by: { uid: null, name: null }`: details contain "Former member" | R9 | new |

Existing tests to modify (mocks only): add `reauthenticateWithPopup: vi.fn()` to the `firebase/auth` factories in `auth.spec.js`, `guard.spec.js`, `SignInView.spec.js`, `App.spec.js`, `householdExit.spec.js`, `sessionExit.spec.js`; add `unsubscribeThisDevice: vi.fn()` to the `@/push.js` factories in `auth.spec.js` and `sessionExit.spec.js`; `del` to the `http.js` mock in `auth.spec.js`. `SettingsView.spec.js`, `push.spec.js`, `http.spec.js`, `locales.spec.js` run unchanged.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`; `npm --prefix api run lint && npm --prefix web run lint`; `npm --prefix web run build`. Manual (TEST-8, task-testing): with the emulators and a seeded member, Download saves `household-cleaning-export-<date>.json`; Delete → popup → sign-in with "Contul tău a fost șters"; another member's History shows "Fost membru".

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: about 265 changed lines in 8 code files (`AccountDataSettings.vue` ~140, `accountExport.js` ~45, `auth.js` ~35, `push.js` ~12, `http.js` ~6, `SignInView.vue` ~10, `SettingsView.vue` ~5, `HistoryRow.vue` ~1) plus two locale files (~50 lines of JSON); new runtime dependencies: none
- Increment budget: fits (10 files, at the limit)

## Risks

- `navigator.share` after the awaited fetch may have lost the user activation on iOS (`NotAllowedError`): handled by the "Save the file" second tap (`tap`); checked manually on an iPhone home-screen app in task-testing, else recorded in `KNOWN_ISSUES.md`.
- A background request in the DELETE window answering 401 or 403 "Not a member": `leaving` silences the 401 path; the only live household listener is `useLivePlan` in `TodayView.vue` (none on Settings, no focus or interval refetch in `web/src`), so `watchRemoval` gets no household 403 while the dialog runs. A later 401 sees no user (`watchSession` checks `auth.user`).
- An irreversible action: two deliberate steps (dialog, then Google popup); Cancel has the focus.
- `reauthenticateWithPopup` with another Google account fails with `auth/user-mismatch` and keeps the original user (Firebase docs): T8.

## Changes since the previous version

- (first version)
