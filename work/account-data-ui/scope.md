---
task: account-data-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: account-data-ui
roadmap_item: new (follow-up "account-data-ui" of account-data-export and account-delete-api)
---

# Scope: Your data in Settings (export download, account delete, former member)

## Goal

A member can download their data export and delete their account from Settings, with no tool other than the app. History names a deleted member's completions "Former member" / "Fost membru".

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Settings has a "Your data" / "Datele tale" section, last before System status, with Download your data and a red Delete account button | Given a signed-in member, when Settings opens, then the section shows both buttons in RO and EN |
| R2 | Download your data calls `GET /api/me/export` and saves the JSON under the server's file name (`Content-Disposition`; fallback `household-cleaning-export-<YYYY-MM-DD>.json`) through a Blob and `<a download>`, revoking the URL after a delay | Given the API answers 200, when the member taps Download, then a file with that name and the answer's bytes is saved |
| R3 | In an iOS standalone app (home-screen PWA) the export goes through the share sheet (`navigator.share({ files })`) when `navigator.canShare({ files })` is true; otherwise R2 | Given standalone iOS and `canShare` true, when the member taps Download, then `navigator.share` receives one JSON file with that name; a cancelled share shows no error |
| R4 | The download button shows progress while pending and a translated error on failure (`reasonOf`) | Given the API fails, when the member taps Download, then an error message is shown and the button is enabled again |
| R5 | Delete account opens a dialog that states the general rules (sole-member households deleted with their photos; in shared ones the member leaves, ownership passes to another member, their chores go to the pool, their completions stay as "Former member"; cannot be undone) and offers Download your data | Given the dialog is open, then the text, Cancel, Download your data and a red Delete account button are shown |
| R6 | The dialog's Delete account opens the Google popup (`reauthenticateWithPopup`, from the click with no `await` before it), then calls `DELETE /api/me` | Given the popup succeeds, when the member confirms, then `DELETE /api/me` is sent once, after the popup |
| R7 | A closed or blocked popup, a different Google account (`auth/user-mismatch`) or an API error keeps the member signed in, with the reason in the dialog; the button can be tried again | Given the popup is closed, then no DELETE is sent and the dialog shows a translated reason |
| R8 | After a 204 the app signs out locally (no push-device DELETE; the browser's push subscription is only unsubscribed), and opens sign-in with "Your account was deleted" / "Contul tău a fost șters", not the session-ended notice | Given a 204, then the user is signed out, the route is sign-in and only the account-deleted notice is shown |
| R9 | History shows "Former member" / "Fost membru" when a completion's `by.name` is null (closes TD-account-delete-api-1) | Given a completion with `by: { uid: null, name: null }`, when History shows it, then its details line contains "Former member" |

## Out of scope

- Per-household consequences in the dialog (needs member counts from the API).
- `reauthenticateWithRedirect` for an iOS standalone app (KI-pwa-install-1; `pwa-standalone-sign-in`).
- Type-to-confirm or a checkbox; any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Dialog + Google popup before every DELETE | one path; the popup is the second confirmation; no 403 round-trip | one more popup if the sign-in was recent | chosen (user) |
| Try DELETE, re-authenticate on 403 | no popup for a fresh sign-in | a popup after an `await` is blocked; two paths | rejected |
| Checkbox or type-to-confirm on top | more friction (Primer, Geist) | the popup already is a deliberate step | rejected (user) |
| Blob + `<a download>` | standard, same-origin, file name from header | fails silently in iOS standalone (WebKit 275288, 263608) | chosen |
| Share sheet in iOS standalone | works where blob downloads fail | more code, testable only with a mocked `navigator.share` | chosen as fallback (user) |
| Generic consequences text | no API change | not per household | chosen (user) |

Sources:

- https://firebase.google.com/docs/reference/js/auth.md (`reauthenticateWithPopup`)
- https://firebase.google.com/docs/auth/web/manage-users (re-authenticate before delete)
- https://github.com/firebase/firebase-js-sdk/blob/main/packages/auth/src/core/user/reauthenticate.ts
- https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a (`download`)
- https://bugs.webkit.org/show_bug.cgi?id=275288, https://bugs.webkit.org/show_bug.cgi?id=211234
- https://primer.style/product/scenario-patterns/delete, https://design-system.service.gov.uk/components/button/

## Constraints and assumptions

- Firebase JS SDK ^13.4, Vuetify ^4.3, vue-i18n ^11; no new dependency.
- The API is unchanged: `GET /api/me/export` (attachment), `DELETE /api/me` (204; 403 "Recent sign-in required" after 5 min, D207).
- After `reauthenticateWithPopup` the SDK stores the new token, so the next `getIdToken()` carries the fresh `auth_time`.
- The Admin SDK delete does not fire `onAuthStateChanged`; the client signs out itself, with the `leaving`-style flag so the session-ended notice (D204) is not shown.
- Locale texts go into one new `account` namespace (auto-loaded by `import.meta.glob`).

## Impact

- Code areas touched: new `AccountDataSettings.vue` and an export/save helper, `stores/auth.js` (re-auth + delete + notice flag), `api/http.js` (a response with headers for the export), `SettingsView.vue`, `HistoryRow.vue`, `SignInView.vue`, `push.js` (local unsubscribe), `i18n/locales/account/{ro,en}.json`.
- Blast radius: medium: an irreversible action and the sign-out path.
- Increment budget: fits (about 250 lines, 10 files).

## Follow-ups

- None new (`pwa-standalone-sign-in` already covers the redirect sign-in).

## Open questions

- None
