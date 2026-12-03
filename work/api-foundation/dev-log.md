---
task: api-foundation
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: api-foundation

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

The plan's step 8 groups the steps into three commits (GIT-3); each increment below is one of them.

## Increment 1: plan steps "1. Package and dependencies" and "7. Lint and format"

- Commit: `5996edb` chore(api): add package, lint and format setup
- Changes: `api/package.json`: ES module package, `engines.node >=22`, scripts `dev`, `start`, `lint`, `format`, `test`, exact versions of the plan installed (caret ranges in `package.json`, locked in the lock file); `api/package-lock.json`: generated; `api/eslint.config.js`: flat config, recommended + `eslint-config-prettier`, then `eqeqeq`, `prefer-const`, `no-var`, `curly` after it; `api/.prettierrc.json`: `{}`; `api/.prettierignore`: `package-lock.json`, `coverage/`; `api/.env.example`: `PORT=3000` with a comment (plan step 2, committed here with the other setup files)
- Decisions: none; the plan's versions were installed as given (no newer patches taken)
- Tests: none yet; `node --test` with no test files exits 0, so the commit passes
- Review focus: the `curly` rule sits after `eslintConfigPrettier`, which would otherwise turn it off
- Deviation from the plan: `.env.example` (step 2) is in this commit instead of the configuration commit; no impact

## Increment 2: plan steps "3. Health route", "4. Error middleware" and "5. App"

- Commit: `549b3ad` feat(api): add app with health route and JSON error handling
- Changes: `api/src/routes/health.js`: `healthRouter`, `GET /` → `{ status: "ok", uptimeSeconds }`; `api/src/middleware/errors.js`: `notFound` and `errorHandler` (status range check, fixed body-parser messages, `headersSent` falls through to Express, 5xx logged and answered as a plain 500); `api/src/app.js`: `createApp({ logRequests = true } = {})` with helmet → morgan (optional) → `express.json({ limit: "100kb" })` → health router → `notFound` → `errorHandler`
- Decisions: `CLIENT_MESSAGES` is a `Map` (critique suggestion), so prototype keys such as `toString` never match; the status check is a small `isErrorStatus` helper and the messages are local variables, because Prettier wrapped the inline expressions over several lines
- Tests: T1 (`GET /api/health` → 200, `status` ok, integer `uptimeSeconds >= 0`, `nosniff`); T2 (`GET /api/missing` → 404 with the exact body, `nosniff`); T3 (invalid JSON → 400, string `error`); T4 (101 kB JSON string with `Content-Type: application/json`, as the critique suggested → 413, string `error`); T5 (bare app with a throwing async handler → 500 with exactly `{ error: "Internal server error" }`, text without `secret detail`, `console.error` mocked and called once with the error)
- Review focus: `errorHandler` in `api/src/middleware/errors.js` (no 5xx message leaks, non-object throws, `headersSent`); helmet registered first in `app.js`, so error responses carry the headers
- Deviation from the plan: T5 drops the check for `at ` (critique suggestion: redundant after the exact body comparison) and also checks that the logged error is the thrown one; checked by hand that the 400 and 413 bodies are the fixed messages (the tests check only for a string, as the plan says)

## Increment 3: plan steps "2. Configuration" and "6. Server"

- Commit: `8582c76` feat(api): add configuration and server entry point with graceful shutdown
- Changes: `api/src/config.js`: pure `loadConfig(env)` → frozen `{ port }`; empty or unset `PORT` → 3000, otherwise a decimal integer from 1 to 65535 or an `Error` naming `PORT`; `api/src/server.js`: loads the configuration (message only, exit 1 on error), `listen` with the Express 5 error callback (exit 1), shutdown on SIGINT/SIGTERM with `process.once`, `server.close()` → exit 0, forced exit 1 after 10 s (`unref`)
- Decisions: the listen error message names the port (`Could not listen on port <port>: <message>`)
- Tests: T6 (`loadConfig` with `{}`, `PORT: ""` → 3000; `PORT: "8080"` → 8080); T7 (`PORT: "abc"` throws an error matching `/PORT/`)
- Review focus: `server.js` shutdown (the timer is `unref`ed, so a clean close is not delayed); `parsePort` rejects `"1e3"`, `"-1"`, `" 80"` through the regular expression
- Deviation from the plan: the configuration is committed after the app, since the server is its only user; no impact

## Increment 4: lock file sync (follow-up to increment 1)

- Commit: `00238f5` chore(api): sync lock file with package.json
- Changes: `api/package-lock.json`: removes the two `"version": "0.1.0"` lines left from a first draft of `package.json` that had a `version` field (removed before increment 1 was committed); npm kept the stale root line, so it was deleted by hand and `npm install --package-lock-only` confirmed the result
- Decisions: a separate commit instead of amending, because pushed or logged SHAs are not rewritten
- Tests: none changed; `npm --prefix api ci` then test and lint pass
- Review focus: none; the diff is two deleted lines
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| install + test: `npm --prefix api ci && npm --prefix api test` (no `api/.env`) | 7 passed, 0 failed |
| lint: `npm --prefix api run lint` | no problems, no output |

## Notes for testing

- Setup: `npm --prefix api ci`, then copy `api/.env.example` to `api/.env`; start with `npm --prefix api run dev`.
- Smoke-checked by hand: `PORT=abc node src/server.js` prints `PORT must be an integer from 1 to 65535, got "abc"` and exits 1; on a free port, `curl -i http://localhost:<port>/api/health` returned 200, `X-Content-Type-Options: nosniff`, and the terminal showed `GET /api/health 200 … ms - 33`; with the port already taken, `PORT=<port> node src/server.js` prints `Could not listen on port <port>: listen EADDRINUSE …` and exits 1.
- Not checked yet: R9 (Ctrl+C in a real terminal, then `$LASTEXITCODE` 0 for the bare `node` process, as the plan describes). Windows cannot deliver SIGTERM to the process, so only SIGINT can be checked there.
