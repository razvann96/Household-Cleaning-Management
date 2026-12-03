---
task: api-foundation
artifact: test-report
round: 1
tested_commit: 72994a3
verdict: pass            # pass | fail
---

# Test report: api-foundation, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300), Git Bash and PowerShell 5.1; no storage or external services (the API has none yet)

## Automated tests

- Clean install and test command (`npm --prefix api ci && npm --prefix api test`, no `api/.env`): 7 passed, 0 failed, 0 skipped
- Lint (`npm --prefix api run lint`): no output, exit code 0; build: none (`web/` does not exist yet)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`app.test.js`) | pass |
| T2 | yes (`app.test.js`) | pass |
| T3 | yes (`app.test.js`) | pass |
| T4 | yes (`app.test.js`) | pass |
| T5 | yes (`errors.test.js`) | pass |
| T6 | yes (`config.test.js`) | pass |
| T7 | yes (`config.test.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1–T4 (`createApp().listen(0)`, closed in `after`) | pass |
| R2 | T6, T7, checks E9, E10 | pass |
| R3 | T1, check E1 | pass |
| R4 | T2, checks E2, E3 | pass |
| R5 | T3, T4, checks E4–E6 | pass |
| R6 | T5 | pass |
| R7 | T1, T2, check E7 | pass |
| R8 | check E8 | pass |
| R9 | checks E12, E13 | pass |
| R10 | lint command | pass |
| R11 | clean install and test command without `api/.env` | pass |

## Exploratory checks

All on `npm --prefix api run dev` with `api/.env` copied from `.env.example` (port 3000), unless stated.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `curl -i /api/health` | 200 `{ status: "ok", uptimeSeconds: <int> }` | 200 `{"status":"ok","uptimeSeconds":0}`, later `8`; `HEAD` also 200 | pass |
| E2 | `GET /api/missing` | 404 `{ "error": "Route GET /api/missing does not exist" }` | exactly that | pass |
| E3 | `DELETE /api/chores/42?x=1` | 404 naming method and path, no query | `{"error":"Route DELETE /api/chores/42 does not exist"}` | pass |
| E4 | `POST /api/health`, JSON `{bad`; then `{"secret":"hunter2"` | 400 fixed message, body not echoed | `{"error":"Request body is not valid JSON"}` both times | pass |
| E5 | `POST` JSON object of 101 kB / of 99 kB | 413 / under the limit, reaches routing | 413 `{"error":"Request body is larger than 100 kB"}` / 404 `Route POST /api/health does not exist` | pass |
| E5b | `POST` a valid JSON value that is not an object or array: a 99 kB string, `"hello"`, `123` | rejected or routed | 400 `{"error":"Request body is not valid JSON"}` (`express.json` strict mode accepts only objects and arrays); `{}` reaches routing (404) | pass, see known issues |
| E6 | `POST` `{bad` with `Content-Type: text/plain` | not parsed as JSON, 404 | 404 in the error format | pass |
| E7 | headers of 200, 400, 404, 413 responses | helmet headers, `X-Content-Type-Options: nosniff`, no `X-Powered-By` | all present on every status; `X-Powered-By` absent | pass |
| E8 | terminal output during E1–E7 | one morgan line per request with method, path, status | one line each, e.g. `GET /api/health 200 2.232 ms - 33`, also for 400/404/413 | pass |
| E9 | `PORT=abc`, `70000`, `0`, `1e3` in `.env`, `npm run dev` | exit 1, message names `PORT`, no stack | `PORT must be an integer from 1 to 65535, got "<value>"`, exit 1, no stack, each value | pass |
| E10 | `PORT=` (empty) in `.env`; no `.env` with `npm start` | default port 3000 | `API listening on http://localhost:3000/api` both times | pass |
| E11 | second server on the same port | exit 1 with a clear message | `Could not listen on port 3000: listen EADDRINUSE …`, exit 1; first server still answers | pass |
| E12 | `node --env-file=.env src/server.js` in its own console; console Ctrl+C (`GenerateConsoleCtrlEvent(CTRL_C_EVENT)`, the event a key press sends) | `SIGINT received, shutting down`, port closed, exit 0 | that line, port closed, node exit code 0 after about 1 s | pass |
| E13 | same with `npm run dev` | node shuts down; npm's shell may ask to terminate the batch job | `SIGINT received, shutting down`, node exit code 0, port closed; `cmd` then shows `Terminate batch job (Y/N)?`, as the plan expects | pass |
| E14 | `npm run dev` without `api/.env` | fails (documented in scope: setup creates `.env`) | `node: .env: not found` | pass |

`README.md` has no manual checks yet (checked); task-doc-updates adds the R2, R8 and R9 steps (plan, Tests). Ctrl+C was sent by a script rather than a key press; Windows cannot deliver SIGTERM, so only SIGINT was checked.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A JSON body that is valid but not an object or array (`"hello"`, `123`) answers 400 "Request body is not valid JSON", which misnames the cause (strict mode); the error format is respected | low |

## Decision

Pass: every plan test passes and all 11 acceptance criteria are met. Continue with task-gitops.
