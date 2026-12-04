---
task: auth-api
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: auth-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 steps 2, 6, T1; R2/R3 steps 3–4, T2–T3; R4 step 5, T4–T5; R5 step 7, T6, T8; R6 step 8, T7, T9; R7 T4, T7, step 9, README in task-doc-updates |
| One logical increment; existing behavior keeps working | pass | changed tests named (T4, T7) with the reason (R4, TEST-7); catalog, health, app, config tests untouched |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 240 production lines in 10 source files (plus two configuration files); no new dependency. At the file limit |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T9, `npm --prefix api test` already starts `firestore,auth` emulators; manual curl check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 207 lines; snippets only for the middleware, the transaction and `requireMember` |
| Follows `docs/standards/` (rule IDs) | pass | SEC-2/4/5/9/10, API-2/3/9, DATA-1/4/5/7, TEST-4/5/7 applied |
| Consistent with `docs/ARCHITECTURE.md` | pass | D19 (Auth from `firebase-admin`), D20 (lazy app, `getAuthClient` only on a request with a token); `users/{uid}` matches the data model (`timeBudget` deferred by the scope) |
| No over-engineering | fail | C1: `getHousehold` kept with no caller |
| Placeholders recorded, with what removes them | pass | none new; TD-read-api-1 and TD-seed-data-1 removed |
| Snippets correct and secure | pass | checked in `firebase-admin` 14: emulator mode skips the signature but checks `aud`/`iss`/`exp`/`sub` (`token-verifier.js`); `FirebaseAuthError.code` is `auth/argument-error`; Express 5 forwards the rethrown error to `errorHandler` (500). `null` defaults avoid Firestore's `undefined` rejection |
| Risks identified | pass | shared default project, `aud` mismatch, web 401, `auth/internal-error` as 401 |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Context; Step 5 | The plan keeps `getHousehold` because "the seed tests still use" it. They do not: `seed-demo`, `seed-store`, `seed-guard` and `seed-generate` never call it, and after step 5 the router calls only `getMemberHousehold`. The only remaining user is the fake store in `households.test.js`, which T4 replaces with `getMemberHousehold`. The function would stay as dead code with a false justification. | Replace `getHousehold` with `getMemberHousehold` (or keep one function whose result carries `isMember`), drop the `toHousehold` extraction if it then has one caller, and correct the Context line. Update the `docs/ARCHITECTURE.md` mention through task-doc-updates. |

## Suggestions

- `seed-demo.test.js`: its `ENV` must gain `FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST`, or the new guard (step 7) makes both seed runs return 1. Say it in T6.
- The fake-store test in `households.test.js` is named "…with a fake store and no Firestore project"; after T4 it needs a project ID for token verification, so rename it to what it still checks (the route uses the injected store).
- `middleware/auth.js` importing `ID_PATTERN` from `routes/households.js` makes a middleware depend on a router; moving the constant to a small shared place (for example `db/firestore.js` or the middleware itself, re-exported) would read better, if it costs no extra file.
- `token.js`: Node here is v24.15, so `import.meta.main` would replace the `process.argv[1] === fileURLToPath(import.meta.url)` comparison, which can miss on Windows when the drive-letter case differs; `engines` says `>=22`, so keep the comparison unless `engines` is raised.

## Decision

changes-requested: run task-planning again for C1; the rest of the plan can stay as it is.
