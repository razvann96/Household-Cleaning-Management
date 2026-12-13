---
task: account-data-ui
artifact: pr
branch: account-data-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/63
---

# feat(web): add Your data to Settings with export download and account delete

## Summary

Settings gets a "Your data" / "Datele tale" section: a member can download their data export (`GET /api/me/export`) and delete their account (`DELETE /api/me`) from the app. The delete goes through a dialog that states the rules, then a Google re-authentication popup, then a local sign-out to the sign-in page with "Your account was deleted". History names a deleted member's completions "Former member" / "Fost membru". No API change.

## Changes

- `web/src/components/AccountDataSettings.vue`: the section (Download your data, red Delete account) and the delete dialog (rules, Cancel, Download your data, Delete account; Cancel focused). The delete calls the store before any `await`, so the popup is not blocked; a closed popup, another Google account (`auth/user-mismatch`) or an API error keeps the member signed in, with the reason in the dialog.
- `web/src/accountExport.js`: `exportFileName` (the server's `Content-Disposition` name, quoted or not; fallback `household-cleaning-export-<YYYY-MM-DD>.json`), `saveExport` (Blob + `<a download>`, URL revoked after 10 s; in an iOS home-screen app the share sheet when `navigator.canShare({ files })`), `shareFile` (a cancelled share is no error; a lost user activation turns the Download button into "Save the file" for a second tap).
- `web/src/stores/auth.js`: `deleteAccount()` (`reauthenticateWithPopup`, then `DELETE /me`, then a local sign-out), the `accountDeleted` flag (no session-ended notice), `POPUP_ERRORS` exported.
- `web/src/api/http.js`: `getFile(path)` → `{ blob, disposition }`.
- `web/src/push.js`: `unsubscribeThisDevice()`, local only (the API already deleted the server copy); a lookup shared with `forgetThisDevice`.
- `web/src/views/SettingsView.vue`: the section before System status. `web/src/views/SignInView.vue`: the account-deleted notice. `web/src/components/HistoryRow.vue`: "Former member" for `by.name === null`.
- `web/src/i18n/locales/account/{en,ro}.json`: the `account` texts.
- Tests: `AccountDataSettings.spec.js`, `accountExport.spec.js`, `HistoryRow.spec.js` (new); `auth.spec.js`, `SignInView.spec.js` (extended).

Production code: 8 files, +312 / -14 lines (a little over the budget's "about 300", accepted in review), plus two locale files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks with the emulators (`seed:catalog` + `seed`), the API and the web dev server, signed in as a seeded member:

- Settings → "Datele tale" → "Descarcă datele tale" saves `household-cleaning-export-<date>.json` with the API's JSON; the name comes from the server's header (quoted or unquoted), else the local date.
- "Șterge contul" → dialog → Google popup (Auth emulator) → sign-in page with "Contul tău a fost șters" and no session-ended notice. Closing the popup or choosing another account keeps the dialog open with the reason.
- Another member's History shows the deleted member's completions as "Fost membru".
- The iOS home-screen share sheet was checked with a simulated `navigator.standalone` / `navigator.share` only (accepted by the user; a real device needs the deploy and `pwa-standalone-sign-in`).

Result: API 257 passed, web 424 passed; lint and build clean.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 2 | pass |

## Tech debt

- None new. Closes TD-account-delete-api-1 (History showed an empty name for an anonymized completion).
- Accepted review findings, without code markers: no store test for R7's API-error case (F1); the dialog can be closed while the popup or the DELETE is pending (F2); the doc comment of `forgetThisDevice` sits above `thisDeviceSubscription()` (F4).
- Known issues: a closed Google popup is reported about 10 s later (Firebase SDK delay, as at sign-in); the iOS share sheet is not verified on a real device.

## Follow-ups

- None new (`pwa-standalone-sign-in` already covers the redirect sign-in for the iOS home-screen app).
