---
task: account-data-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: account-data-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Steps 5–6/T1; R2 Steps 1, 3/T2; R3 Step 3/T3; R4 Step 5/T4; R5 Step 5/T5; R6 Steps 4–5/T6; R7 T7, T8; R8 Steps 2, 4, 6/T9–T11; R9 Step 6/T12 |
| One logical increment; existing behavior keeps working | pass | `signOut()`, `endSession()` and `forgetThisDevice()` keep their behavior; `forgetThisDevice` only reuses an extracted lookup (`push.spec.js` still covers it) |
| Within the increment budget (files, lines, dependencies) | pass | 8 code files + 2 locale files (data, as in earlier tasks). Own estimate: `AccountDataSettings.vue` ~170–190 (`MemberActionDialog.vue` alone is 137, measured), `accountExport.js` ~50, `auth.js` ~40, `push.js` ~12, `SignInView.vue` ~12, `http.js` ~6, `SettingsView.vue` ~5, `HistoryRow.vue` ~1 → about 295–315 lines: at the limit, no room for extras. No dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 12 tests for 9 requirements, each 1–3; commands and a TEST-8 manual check given. `HistoryRow.spec.js` and `accountExport.spec.js` are new files, as stated |
| Concise: under about 200 lines, snippets only for critical parts | pass | 197 lines; snippets only for the popup ordering, the delete sequence and the save path |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-3 (all calls through `http.js`), VUE-5, VUE-6, API-4, SEC-3, SEC-8, TEST-8 cited and exist |
| Consistent with `docs/ARCHITECTURE.md` | pass | No API or data model change; uses D204 (`leaving`/`sessionEnded`) and D207 (5-minute re-auth) as documented |
| No over-engineering | pass | No new layer or option; the "Save the file" second tap is the only addition beyond the scope (see Suggestions) |
| Placeholders recorded, with what removes them | pass | None; TD-account-delete-api-1 closed by R9 |
| Snippets correct and secure | pass | `reauthenticateWithPopup` is called before any `await` in both `deleteAccount` and `confirmDelete` (R6); `leaving` is set after the popup and reset on the error path; `user` is nulled before the Firebase sign-out, so the listener sets no `sessionEnded`; the 10 s revoke delay avoids a cancelled download; `res.attachment` produces `filename="…"`, which the regex matches |
| Risks identified | pass | Share-sheet activation loss, background 401/403 during the DELETE (verified: `watchSession` checks `auth.user`, `watchRemoval` only `/households/<current>`), `auth/user-mismatch` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | | none | |

## Suggestions

- The "Save the file" button after a `tap` result is a decision beyond the confirmed scope (AGENTS.md rule 5). It is small and mitigates R3's documented risk; mention it to the user at task-testing, or drop it if the iPhone check shows `navigator.share` keeps the activation.
- The size is at the limit: keep `AccountDataSettings.vue` lean (reuse `BaseState`, no extra wrappers); if it grows past ~190 lines, move the dialog into its own component only if the file budget allows (it does not today: 10 files).
- In `confirmDelete`, a rejected `router.replace` after a 204 would show a delete error for an account already deleted; `router.replace` resolves with a navigation failure instead of rejecting, so this is unlikely, but keep the navigation out of the `.catch` path (e.g. `.then(() => router.replace(...).catch(() => {}))`).
- The `firebase/auth` mock additions in `guard.spec.js`, `App.spec.js`, `householdExit.spec.js` are only needed if those tests reach `deleteAccount`; Vitest reports a missing mock export only on access. Add them only where a test fails.

## Decision

Approved: development can start.
