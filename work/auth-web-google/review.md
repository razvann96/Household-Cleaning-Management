---
task: auth-web-google
artifact: review
round: 1
plan_version: 2
reviewed_commit: 4f755b5    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: auth-web-google, round 1

## Reviewed

- `git diff main...4f755b5`: 23 files, +2984 / -149 lines (of which `package-lock.json` +2050 and task files +434); production code: 7 code files, 246 changed lines, plus 2 locale files, `.env.example` and `package.json`, as in `dev-log.md`
- build: ok; test: web 69 passed, 0 failed (16 files), API passed (exit 0, unchanged code); lint: no problems (web and API)
- Production bundle: the only `connectAuthEmulator` call left is the SDK's own (`getAuth` reads `__FIREBASE_DEFAULTS__`); the app's `import.meta.env.DEV` branch is dropped (R1)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `710d064` | 1. Dependency and `firebase.js` | conforms; lazy, Auth only (SEC-12), `env` as a parameter (JS-8); T1 |
| 2 | `d8e1669` | 2. Auth store | conforms; plain user copy (SEC-3), `firstState` per Pinia, sign-out on a failed `PUT /me` (R3); `put` moved here, justified; see F3 |
| 3 | `b49d769` | 3. `http.js` | conforms; token per request inside the `try`, never stored or logged (SEC-3, SEC-10); comment fix TD-web-foundation-F1; T6, T7 |
| 4 | `da38c73` | 4. Router, 5. Sign-in page (and Step 7 locales) | conforms; merged steps justified (mutual import); `safeRedirect` covers `//`, `/\`, absolute URLs, non-strings (R7); errors translated, never `error.message` (VUE-5); see F2 |
| 5 | `e37a09a` | 6. Shell and navigation | conforms; navigation hidden on `sign-in`; 44 px targets (VUE-6); file 150 lines (VUE-1); see F1 |
| 6 | `3163072` | 7. Texts and configuration (`.env.example`) | conforms; public values only (SEC-6) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/AppNavigation.vue:19` | If Firebase `signOut` rejects, the click handler's promise rejects unhandled: the user stays signed in with no message | VUE-5 | Catch the error and show a translated message, or record it; accepted as debt |
| F2 | nit | `web/src/views/SignInView.vue:8` | The view imports `safeRedirect` from `@/router`, the module that creates the app router and registers the guard; a view then depends on the router instance (and it forced Steps 4 and 5 into one commit) | VUE-1 | Move `safeRedirect` to its own small module (for example `router/redirect.js`); accepted as debt |
| F3 | nit | `web/src/stores/auth.js:46` | If the compensating `signOut()` rejects, its error replaces the `PUT /me` error and `user` stays set | | Sign out in its own `try`, keep the original error; accepted as debt |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no new placeholders; `VITE_DEMO_HOUSEHOLD_ID` stays under TD-rooms-chores-views-1)
- Accepted as debt in this review: F1, F2, F3 (task-doc-updates records them, with the known issues in `dev-log.md`: store data kept after sign-out, sign-out in another tab)

## Decision

approved: continue with task-testing. The 360 px app bar (title, name, sign-out button, switcher) and both manual checks of the plan (dev sign-in, `build` + `preview` popup URL) are for task-testing.
