---
task: account-data-ui
artifact: dev-log
plan_version: 1
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: account-data-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `http.js`: `getFile`"

- Commit: `717dbc0` feat(web): add getFile to the http client for downloads
- Changes: `web/src/api/http.js`: `getFile(path)` → `{ blob, disposition }`, through `send()`
- Decisions: none
- Tests: none planned for this step; covered through T4 (mocked) and the manual check
- Review focus: an error answer still goes through `send()` (ApiError, error listeners)
- Deviation from the plan: none

## Increment 2: plan step "2. `push.js`: local unsubscribe"

- Commit: `b817def` feat(web): add a local-only push unsubscribe for the account delete
- Changes: `web/src/push.js`: `thisDeviceSubscription()` extracted from `forgetThisDevice`; new `unsubscribeThisDevice()` (no API call)
- Decisions: none
- Tests: `push.spec.js` unchanged (6 pass) covers the refactored `forgetThisDevice`; `unsubscribeThisDevice` is mocked in T9
- Review focus: neither function rejects (`pushRegistration` never rejects, `getSubscription` and `unsubscribe` are caught)
- Deviation from the plan: none

## Increment 3: plan step "3. `accountExport.js`"

- Commit: `da8b4c6` feat(web): save the account export as a file or through the share sheet
- Changes: `web/src/accountExport.js`: `exportFileName`, `shareFile`, `saveExport` as planned
- Decisions: none
- Tests: T2 (header name and dated local fallback; `<a download>` gets the name and blob URL, is removed, URL revoked only after the timer); T3 (standalone + `canShare`: one file with the name; `AbortError` → `cancelled`; `NotAllowedError` → `tap` with the file)
- Review focus: `shareFile` rethrows errors other than Abort/NotAllowed; the revoke delay
- Deviation from the plan: none

## Increment 4: plan step "4. `stores/auth.js`: `deleteAccount` and `accountDeleted`"

- Commit: `0ef1929` feat(web): add the account delete to the auth store
- Changes: `web/src/stores/auth.js`: exported `POPUP_ERRORS`, `accountDeleted` (cleared with `sessionEnded` on sign-in), `deleteAccount()` as in the plan snippet; `web/src/stores/__tests__/auth.spec.js`: mocks for `reauthenticateWithPopup`, `del`, `unsubscribeThisDevice`; `fakeAuth.currentUser` reset in `beforeEach`
- Decisions: none
- Tests: T6 (popup called synchronously, `del` not yet; after it, `del("/me")` once); T7 (popup closed: rejects, no `del`, user kept, no sign-out); T9 (a 401 → `endSession()` during the DELETE and the listener reporting null both leave `sessionEnded` false; `accountDeleted` true, user null, `unsubscribeThisDevice` called, `forgetThisDevice` not)
- Review focus: `leaving` reset on the DELETE error path; ordering `accountDeleted` before `user = null`; the popup call before any `await` (a missing `currentUser` throws inside the async function, so it rejects like a popup error)
- Deviation from the plan: the `firebase/auth` mock additions in `guard.spec.js`, `SignInView.spec.js`, `App.spec.js`, `householdExit.spec.js`, `sessionExit.spec.js` and the `@/push.js` one in `sessionExit.spec.js` were not needed (Vitest fails only on access; the full suite passes), as the critique suggested

## Increment 5: plan step "5. `AccountDataSettings.vue`" (with step 7, locales)

- Commit: `70f085b` feat(web): add the your-data section with export download and account delete
- Changes: `web/src/components/AccountDataSettings.vue`: the section and the delete dialog (173 lines); `web/src/i18n/locales/account/{en,ro}.json`: the `account` texts
- Decisions: `delete.rules` is an object of four sentences (`sole`, `shared`, `final`, `download`), one paragraph each; the navigation after the 204 is in the `.then` success handler with its own `.catch`, so it never reaches the delete error path (critique suggestion)
- Tests: T1 (RO and EN heading and buttons); T4 (`getFile` rejects 500: error text with the server reason, button enabled again); T5 (rules text, Cancel, Download, Delete account); T8 (`auth/user-mismatch`: dialog shows the mismatch reason, confirm enabled, route unchanged); T10 (resolve → route `sign-in`, waited with `vi.waitFor`: the open dialog's Vuetify back-button guard resolves the navigation in a `setTimeout`)
- Review focus: `confirmDelete` is not `async` and calls `deleteAccount()` first (R6); `download()` with a waiting file calls `shareFile` as its first statement (user activation); the download error shows in the section and in the dialog
- Deviation from the plan: (1) the locales (step 7) are committed with this step, since the component's tests need them. (2) "Save the file" is not a separate button: while a `tap` file waits, the Download button (in the section and in the dialog) reads "Save the file" and calls `shareFile` as its first statement. Why: one button per place, fewer lines, the same action in the dialog. Impact: the file is cleared after `saved` or `cancelled` (the next tap downloads again); after `tap` or an unexpected share error it is kept, so the member can retry, where the plan cleared it always. No new test: T3 covers the `tap` result

## Increment 6: plan step "6. Pages"

- Commit: `8b24df2` feat(web): show the your-data section, the deleted notice and former members
- Changes: `web/src/views/SettingsView.vue`: the section before System status; `web/src/views/SignInView.vue`: `POPUP_ERRORS` from the store, the `account-deleted` notice; `web/src/components/HistoryRow.vue`: `by.name ?? t("account.formerMember")`
- Decisions: none
- Tests: T11 (`accountDeleted`: `account-deleted` shown, `session-ended` not); T12 (new `HistoryRow.spec.js`: `by: { uid: null, name: null }` shows "Former member"; a skipped completion, so no photo menu)
- Review focus: `SettingsView.spec.js` runs unchanged with the new section mounted. After the delete, the stores reset through `App.vue`'s watcher of `auth.user?.uid` (`household.forget()`, default theme), as after the sign-out button; `sessionExit.js` redirects only when `sessionEnded`, so no `?redirect=` competes with the component's `router.replace`
- Deviation from the plan: none

## Increment 7: fix X1 (test report round 1): unquoted export file name

- Commit: `1be7361` fix(web): read the unquoted export file name from Content-Disposition
- Changes: `web/src/accountExport.js`: `exportFileName` matches `filename="…"` and `filename=…` (unquoted, up to `;` or a space), as Express `res.attachment` quotes the name only when needed
- Decisions: `filename*=` (RFC 5987) is not parsed; the API never sends it for this ASCII name, and the local-date fallback stays
- Tests: T2 extended: the unquoted header with a day different from `today` returns the server's name, not the fallback
- Review focus: the regex alternation (quoted group first)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 257 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 424 passed, 0 failed (58 files); round 2: the same after the fix (API not touched, not rerun) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems; round 2: web lint no problems |
| build: `npm --prefix web run build` | built (round 2 too) |

Size: 8 code files, 310 insertions and 14 deletions (about 324 changed lines, a little over the budget's "about 300") (comments included), plus two locale files; a little over the plan's estimate, within the critique's 295–315 range. No new dependency.

## Notes for testing

- Start the emulators, the API and the web app (`AGENTS.md`); sign in with a seeded member and open Settings → "Datele tale".
- Download saves `household-cleaning-export-<date>.json` (desktop browser); in an iPhone home-screen app it opens the share sheet. If the sheet does not open after the download, the same Download button (in the section and in the dialog) changes its label to "Salvează fișierul": tap it again (the critique asks to tell the user about this second tap, or drop it if the first one works).
- Delete account → dialog → Google popup (the Auth emulator popup) → sign-in page with "Contul tău a fost șters". Closing the popup or picking another account keeps the dialog open with the reason.
- Another member's History shows the deleted member's completions as "Fost membru".
- Round 2: check the download name with the API's unquoted header (E5); R3 on a real iPhone home-screen app, if one is available.
- More than 5 minutes after the sign-in the server needs the fresh popup sign-in (D207); the popup always runs first, so a 403 should not appear.
