---
task: api-foundation
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: api-foundation
roadmap_item: api-foundation
---

# Scope: API foundation

## Goal

A developer can install, start, lint and test an Express 5 API in `api/` that answers `GET /api/health`, logs every request, sends security headers and returns every error as JSON; the later API tasks build on it.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `createApp()` builds the Express app without listening; `src/server.js` reads the configuration and calls `listen()` (API-7) | Given a test, when it calls `createApp().listen(0)`, then the API answers on the chosen port and the test closes it. |
| R2 | Configuration comes from environment variables, read in one module: `PORT` (default 3000); `api/.env.example` documents it | Given `PORT=abc`, when the configuration is loaded, then startup fails with a message that names `PORT`. |
| R3 | `GET /api/health` answers `200 { "status": "ok", "uptimeSeconds": <integer> }` without touching any database | Given a running API, when `GET /api/health` is called, then it returns 200 with `status` `"ok"` and a non-negative integer `uptimeSeconds`. |
| R4 | Unknown routes answer 404 in the common error format (API-4, API-6) | Given a running API, when `GET /api/missing` is called, then it returns 404 with `{ "error": "Route GET /api/missing does not exist" }`. |
| R5 | JSON bodies are parsed with an explicit 100 kB limit; bad bodies answer in the common error format | Given a running API, when a body with invalid JSON is posted, then it returns 400 `{ error }`, and when a body over 100 kB is posted, then it returns 413 `{ error }`. |
| R6 | An unexpected error answers 500 `{ "error": "Internal server error" }`; the stack trace goes only to the server log (API-6) | Given a handler that throws, when it is called, then the response is 500 with that body and contains no stack trace. |
| R7 | `helmet()` sets security headers on every response (SEC-7) | Given a running API, when any route is called, then the response has `X-Content-Type-Options: nosniff`. |
| R8 | Every request is logged with `morgan('dev')`; tests can run without the log lines | Given `npm --prefix api run dev`, when `GET /api/health` is called, then the terminal shows one line with the method, path and status. |
| R9 | The server shuts down cleanly on SIGINT and SIGTERM (`server.close()`, forced exit after a timeout) | Given `npm --prefix api run dev`, when Ctrl+C is pressed, then the server stops accepting connections and the process exits with code 0. |
| R10 | ESLint (recommended + `eqeqeq`, `prefer-const`, `no-var`, `curly`) and Prettier both run in `npm --prefix api run lint` (JS-10) | Given the finished code, when `npm --prefix api run lint` runs, then it reports nothing. |
| R11 | `npm --prefix api test` runs the `node:test` suite in `api/test/` (TEST-1, TEST-2) | Given a fresh checkout without `api/.env`, when `npm --prefix api ci` and `npm --prefix api test` run, then all tests pass. |

## Out of scope

- CORS (SEC-8: same origin through the Vite proxy), Firestore and `GET /api/health/ready` (firestore-connection), authentication (auth-api)
- Rate limiting, API docs (Swagger/OpenAPI), request IDs, JSON logs
- A validation library such as zod: the configuration is parsed by hand
- The web app and its Prettier setup (web-foundation aligns with this one)

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| morgan (`dev` format) for request logs | used in the course's Express chapter; one small dependency; readable lines | text only, no structured fields | chosen |
| Hand-written logging middleware | no dependency | more code to test and explain | rejected |
| pino-http (starter) | structured JSON, fast, redaction | pulls in pino; hard to read in a terminal | rejected |
| `node --env-file=.env` in the dev script | what `AGENTS.md` and the README document; Node 20.6+ | fails when `.env` is missing (setup creates it from `.env.example`) | chosen |
| `node --env-file-if-exists=.env` (starter) | starts without `.env` | needs Node 22.9+; differs from the documents | rejected |
| Config parsed with zod (starter) | declarative schema | one more runtime dependency for one variable | rejected |

Versions checked on npm on 2026-12-03: express 5.3.0, helmet 8.3.0, morgan 1.12.1, eslint 10.16.0, @eslint/js 10.0.1, globals 17.15.0; local Node 24.15.0.

Sources:

- https://expressjs.com/en/guide/migrating-5.html
- https://expressjs.com/en/guide/error-handling.html
- https://nodejs.org/api/cli.html#--env-fileconfig
- https://www.npmjs.com/package/morgan
- https://www.npmjs.com/package/pino-http
- https://helmetjs.github.io/
- `C:\master\TIC\materie\curs\22_backend-programming_expressjs.md` (course: morgan, error middleware)

## Constraints and assumptions

- Node.js 22+, ES modules (`"type": "module"`, JS-6); Express 5 forwards rejected promises to the error handler, so no async wrapper is needed.
- Prettier covers `api/` only, with double quotes and semicolons, as in the standards' examples; `eslint-config-prettier` turns off the rules that clash.
- The `lint` script runs ESLint and `prettier --check`, so the lint command in `AGENTS.md` stays the same.
- Code ported from the starter (`be/`) is rewritten to the standards, without the starter's comments.
- On Windows, SIGTERM from another process cannot be caught, so R9 is checked by hand with Ctrl+C (TEST-8: the steps go in `README.md`).

## Impact

- Code areas touched: new `api/` folder: `package.json`, `src/app.js`, `src/server.js`, `src/config.js`, the health route, the error middleware; tooling: `eslint.config.js`, Prettier config and ignore file, `.env.example`.
- Blast radius: low; the API is new and nothing depends on it yet.
- Increment budget: fits; about 150 lines of production code in 6 files plus 4 tooling files. Runtime dependencies: express and helmet (the scaffold exception in `AGENTS.md`) plus morgan, the one new dependency allowed. Development tools: eslint, @eslint/js, globals, prettier, eslint-config-prettier.

## Split and placeholders

Not needed.

## Follow-ups

- None

## Open questions

- None
