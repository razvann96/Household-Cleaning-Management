---
task: auth-web-google
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: auth-web-google, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to steps and to T1–T14; R9's README part goes to task-doc-updates, as in earlier tasks |
| One logical increment; existing behavior keeps working | pass | Existing specs build their own router from `routes` (no guard); `App.spec.js` gets a signed-in user (T14, TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: 7 code files plus `package.json`, about 250–280 production lines; locale files and `.env.example` count as data (precedent: rooms-chores-views critique). One runtime dependency, `firebase` 13.4.0 (`npm view firebase version` confirms the latest). `AppNavigation.vue` grows from 112 to about 160 lines (VUE-1) |
| Testable: essential tests mapped to requirements, commands given | pass | Security cases covered: R7 (T9), R3 (T5, T12). Commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 208 lines; snippets only for the emulator switch, the store, the guard and `safeRedirect` |
| Follows `docs/standards/` (rule IDs) | pass | SEC-1 (popup), SEC-3 (token per request, `signOut(auth)`), VUE-3 (`http.js` imports `getAppAuth`, not the store), VUE-4 (`requiresAuth`, one `beforeEach`), VUE-5, JS-8 (`env` as a parameter), TEST-5 |
| Consistent with `docs/ARCHITECTURE.md` | pass | Locales per feature folder (D16); API unchanged; `PUT /api/me` exists (`api/src/routes/me.js:17`); the emulator project `demo-household-cleaning` matches `api/.env.example` |
| No over-engineering | pass | No VueFire, no token cache, no redirect flow |
| Placeholders recorded, with what removes them | pass | None new; `VITE_DEMO_HOUSEHOLD_ID` stays under TD-rooms-chores-views-1 |
| Snippets correct and secure | pass | `init()` returns one promise; the store keeps a plain user object; `safeRedirect` rejects `//`, `/\`, absolute URLs and non-strings; the `getIdToken()` call sits inside the `try` around `fetch` |
| Risks identified | fail | The production-build check expects a result the build will not give (C1) |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1; Tests, "Production build (R1)" | `getAppAuth()` passes the whole `import.meta.env` to `emulatorUrl`. In a build, Vite replaces a whole-object `import.meta.env` with an object literal holding every `VITE_*` variable, and `vite build` loads `web/.env.local` too. So `127.0.0.1:9099` is in `web/dist` whenever `.env.local` sets the emulator host (the README's setup), and the planned `grep` finds it: the manual check fails although the runtime behavior is correct. The fallback sentence covers only a kept call, not this string. The check must be repeatable and true (TEST-8) | Make the check match the code. Either guard the call with a literal `import.meta.env.DEV` in `getAppAuth()` (for example `if (import.meta.env.DEV) { const url = emulatorUrl(import.meta.env); … }`), so the build drops the branch, and state what the grep may still find; or drop the grep and name T1 (`DEV: false` gives `null`) as the proof of R1's "never calls `connectAuthEmulator`", with a repeatable check that does not depend on bundle contents |

## Suggestions

- Step 6: the listener sets `auth.user` before `PUT /api/me` answers, so `<AppNavigation v-if="auth.user" />` shows the navigation on `/sign-in` while the request runs; a click on a link then passes the guard, and a failing PUT signs the user out on a protected page. Hiding the navigation on the `sign-in` route (`auth.user && route.name !== "sign-in"`) costs one condition.
- T7 (`getIdToken` rejects) is not a security or data case; keep it only if it stays a few lines.
- Step 2: say that `firstState` lives inside the setup function of `defineStore`, so each Pinia instance (each test) gets its own promise.

## Decision

changes-requested: run task-planning again for C1.
