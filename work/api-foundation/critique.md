---
task: api-foundation
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: api-foundation, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7 by T1–T7 and steps 2–6; R8, R9, R2 (startup) by repeatable manual steps; R10 and R11 by the lint and test commands. R9: the scope's criterion runs under `npm run dev`, but the plan reads exit code 0 from the bare `node` process, because npm's Windows wrapper sets its own code. Accepted: the code under test is the node process; task-testing checks R9 that way. |
| One logical increment; existing behavior keeps working | pass | New `api/` folder only; nothing outside it changes. |
| Within the increment budget (files, lines, dependencies) | pass | Own estimate: 10 files (5 source, 5 config, counted conservatively), about 140–160 lines, exactly at the file limit. Runtime: express and helmet (scaffold exception) plus morgan. All eight versions confirmed with `npm view` on 2026-12-03. |
| Testable: essential tests mapped to requirements, commands given | pass | 7 tests, each mapped; one success path per requirement plus the error cases (400, 413, 500 without leak, bad `PORT`). |
| Concise: under about 200 lines, snippets only for critical parts | pass | 212 lines, just over the target; snippets cover the critical parts (validation, error handler, shutdown). Not blocking; see suggestions. |
| Follows `docs/standards/` (rule IDs) | pass | API-4, API-6, API-7, JS-6, JS-8, JS-10, SEC-7, SEC-8, TEST-1, TEST-2, TEST-8, GIT-3 cited and applied. `node --test` with no test files exits 0 (checked), so the first commit of GIT-3 passes. |
| Consistent with `docs/ARCHITECTURE.md` | pass | Express 5 in `api/`, `node:test` (D4), separate `package.json` (D5); the `src/routes` and `src/middleware` layout goes into the architecture through task-doc-updates. |
| No over-engineering | pass | The zod, pino and CORS code from the starter is left out; `logRequests` is the only option, and R8 needs it. |
| Placeholders recorded, with what removes them | pass | None needed. |
| Snippets correct and secure | pass | `curly` placed after `eslint-config-prettier`, which turns it off; the empty `PORT` case is handled; the fixed body-parser messages avoid echoing the request body; 5xx answers never leak the message; `headersSent` falls through to Express; `process.once` lets a second Ctrl+C end the process at once. |
| Risks identified | pass | Watcher vs. signal handling, npm exit codes on Windows, parser `error.type` changes, empty `PORT`, patch releases. |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| – | – | None | – |

## Suggestions

- T4: send `Content-Type: application/json`, as T3 does. Without it, `fetch` sends `text/plain`, `express.json` skips the body and the test gets 404 instead of 413.
- After the tests are written, confirm that `npm --prefix api test` reports 7 tests: `node --test` also exits 0 when it finds no files, so a discovery miss would pass silently.
- `CLIENT_MESSAGES[error.type]` also finds prototype keys (`toString`); `Object.hasOwn(CLIENT_MESSAGES, error.type)` or a `Map` avoids that. No client can set `type` today, so this is only hardening.
- T5: the check for `at ` is redundant once the body is compared exactly; it can be dropped.
- Future revisions: trim the plan toward 200 lines, for example by describing `config.js` instead of giving it in full.

## Decision

Approved: development can start.
