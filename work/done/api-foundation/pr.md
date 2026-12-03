---
task: api-foundation
artifact: pr
branch: api-foundation
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/1
---

# feat(api): add Express 5 API foundation

## Summary

Adds the `api/` package: an Express 5 API that a developer can install, start, lint and test. It answers `GET /api/health`, logs every request, sends security headers and returns every error as JSON. The later API tasks build on it.

## Changes

- `api/package.json`, `api/package-lock.json`: ES module package (Node 22+), scripts `dev`, `start`, `lint`, `format`, `test`; runtime dependencies express 5.3.0, helmet 8.3.0, morgan 1.12.1
- `api/eslint.config.js`, `api/.prettierrc.json`, `api/.prettierignore`: ESLint (recommended + `eqeqeq`, `prefer-const`, `no-var`, `curly`) and Prettier, both run by `npm run lint`
- `api/.env.example`: documents `PORT=3000`
- `api/src/config.js`: pure `loadConfig(env)`; `PORT` defaults to 3000, otherwise must be an integer from 1 to 65535, or startup fails with a message naming `PORT`
- `api/src/app.js`: `createApp({ logRequests })` builds the app without listening: helmet, morgan (`dev`), `express.json({ limit: "100kb" })`, the health router, then the error middleware
- `api/src/routes/health.js`: `GET /api/health` → `200 { "status": "ok", "uptimeSeconds": <integer> }`
- `api/src/middleware/errors.js`: 404 `{ "error": "Route <METHOD> <path> does not exist" }`; fixed 400/413 messages for invalid or oversized JSON bodies; any other error answers 500 `{ "error": "Internal server error" }`, with the stack only in the server log
- `api/src/server.js`: loads the configuration, listens, shuts down cleanly on SIGINT/SIGTERM (`server.close()`, forced exit after 10 s)
- `api/test/{app,errors,config}.test.js`: 7 `node:test` tests (T1–T7)

## How to test

```bash
npm --prefix api ci
npm --prefix api test
npm --prefix api run lint
```

Manual checks (from `test-report.md`), after copying `api/.env.example` to `api/.env` and running `npm --prefix api run dev`:

- `curl -i http://localhost:3000/api/health` → 200 `{"status":"ok","uptimeSeconds":…}` with `X-Content-Type-Options: nosniff`; the terminal shows one morgan line per request
- `GET /api/missing` → 404 in the error format; invalid JSON → 400; a JSON body over 100 kB → 413
- `PORT=abc` in `.env` → `PORT must be an integer from 1 to 65535, got "abc"`, exit code 1
- Ctrl+C → `SIGINT received, shutting down`, the port closes, node exits with code 0 (on Windows, `cmd` may then ask `Terminate batch job (Y/N)?`)

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None. Accepted in review (nit F1): a 4xx error thrown without a message would answer `{}`; this cannot happen today, and later tasks that add their own 4xx errors should fall back to a fixed message.

## Follow-ups

- None. Known issue for task-doc-updates: a valid JSON body that is not an object or array (`"hello"`, `123`) answers 400 "Request body is not valid JSON", which misnames the cause (low).
