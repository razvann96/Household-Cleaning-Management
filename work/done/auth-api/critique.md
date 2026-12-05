---
task: auth-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: auth-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | unchanged from round 1: R1 steps 2, 6, T1; R2/R3 steps 3–4, T2–T3; R4 step 5, T4–T5; R5 step 7, T6, T8; R6 step 8, T7, T9; R7 T4, T7, step 9, README in task-doc-updates |
| One logical increment; existing behavior keeps working | pass | changed tests named (T4, T6, T7) with the reason (R4, TEST-7); `seed-generate.test.js` only changes an import |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 240 production lines in 10 source files, plus `package.json` and `.env.example`; no new dependency. At the file limit |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T9 mapped; `npm --prefix api test` and lint; manual curl check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 213 lines, of which 9 are the change table; snippets only for the middleware, the transaction and `requireMember` |
| Follows `docs/standards/` (rule IDs) | pass | SEC-2/4/5/9/10, API-2/3/9, DATA-1/4/5/7, TEST-4/5/7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D19, D20 (`getApp` stays lazy; `getAuthClient` only on a request with a token); `ID_PATTERN` and `getMemberHousehold` rows updated by task-doc-updates |
| No over-engineering | pass | `getHousehold` replaced, no `toHousehold` helper; `ID_PATTERN` moved to an existing file, not a new one |
| Placeholders recorded, with what removes them | pass | none new; TD-read-api-1 and TD-seed-data-1 removed |
| Snippets correct and secure | pass | `requireMember` reads `req.user`, set by `authenticate` mounted before the router (step 6); `getApp` shared by `getDb` and `getAuthClient`, and `closeDb` still resets `app` and `db` |
| Risks identified | pass | unchanged from round 1 |

## Previous required changes

| ID | Status | Notes |
| --- | --- | --- |
| C1 | resolved | Files 5 and Step 5 replace `getHousehold` with `getMemberHousehold`; verified that its only callers are the router (`routes/households.js:15`) and the fake store (`households.test.js:198`), both changed; Context corrected |

## Required changes

None.

## Suggestions

- Context, line 19: a missing line break joins the `db/households.js` item and the `seed/demo.js` item; harmless, the content is right.
- Step 1: keep the "Before the cache" comment on the project-ID check inside `getApp`, since `getAuthClient` now relies on it too.

## Decision

approved: development can start.
