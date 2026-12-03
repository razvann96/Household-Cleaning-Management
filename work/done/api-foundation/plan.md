---
task: api-foundation
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: API foundation

## Summary

Create the `api/` package: an Express 5 app built by `createApp()` (API-7) with helmet, morgan, a 100 kB JSON body parser, `GET /api/health`, a 404 handler and one JSON error handler (API-4, API-6); a `server.js` entry point that reads the configuration from a pure `loadConfig(env)`, listens and shuts down on SIGINT/SIGTERM; ESLint + Prettier in `npm run lint`; `node:test` tests that start the app on a free port. Nothing outside `api/` changes.

## Context

- `work/api-foundation/scope.md`: R1–R11 and the dependency versions checked on 2026-12-03; standards cited inline below.
- Starter `be/src/server.js` and `be/eslint.config.js`: reference for the shutdown handler and the flat config; its zod config, pino, CORS and single quotes are not ported.
- Root `.gitignore` already ignores `node_modules/` and `.env` (keeps `.env.example`); `.gitattributes` forces LF, as Prettier does.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/package.json` | create | ES module package, scripts, dependencies, `engines.node >=22` |
| 2 | `api/.env.example` | create | documents `PORT=3000` (R2) |
| 3 | `api/src/config.js` | create | `loadConfig(env)`: pure, validates `PORT` (R2) |
| 4 | `api/src/app.js` | create | `createApp(options)`: middleware order, routes, handlers (R1, R5, R7, R8) |
| 5 | `api/src/routes/health.js` | create | router for `GET /api/health` (R3) |
| 6 | `api/src/middleware/errors.js` | create | `notFound` and `errorHandler` (R4, R5, R6) |
| 7 | `api/src/server.js` | create | load config, listen, graceful shutdown (R1, R2, R9) |
| 8 | `api/eslint.config.js` | create | flat config (R10) |
| 9 | `api/.prettierrc.json` | create | Prettier defaults made explicit for editors (R10) |
| 10 | `api/.prettierignore` | create | skip `package-lock.json`, `coverage/` |
| – | `api/package-lock.json`; `api/test/{config,app,errors}.test.js` | generated; create | lock file and tests (not counted) |

`README.md` (setup, the manual checks of R8/R9) and `docs/ARCHITECTURE.md` (the `api/src` layout) are updated by task-doc-updates, as `AGENTS.md` assigns them; this plan only lists the steps they must contain (see Tests).

## Steps

### Step 1. Package and dependencies

Create `api/package.json` by hand (`"name": "household-cleaning-api"`, `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }`), then install from the repository root:

- runtime: `npm --prefix api install express@5.3.0 helmet@8.3.0 morgan@1.12.1`
- development: `npm --prefix api install -D eslint@10.16.0 @eslint/js@10.0.1 globals@17.15.0 prettier@3.10.2 eslint-config-prettier@10.1.9`

Scripts (no globs and no quotes: npm runs them in `cmd.exe` on Windows): `dev` `node --env-file=.env src/server.js`; `start` `node src/server.js`; `lint` `eslint . && prettier --check --log-level warn .` (silent on success, lists unformatted files); `format` `prettier --write .`; `test` `node --test`.

`node --test` without arguments finds `test/**/*.js` and `**/*.test.js` and skips `node_modules` (Node 22+ default patterns). No `--watch` in `dev`: see Risks.

### Step 2. Configuration (`src/config.js`)

A pure function (JS-8); `server.js` passes `process.env`, tests pass plain objects. `PORT` unset or empty (`PORT=` in `.env`) means the default, because `Number("")` is `0`, not `NaN`. Accept only a decimal integer from 1 to 65535.

```javascript
const DEFAULT_PORT = 3000;

export function loadConfig(env) {
  return Object.freeze({ port: parsePort(env.PORT) });
}

function parsePort(value) {
  if (value === undefined || value === "") {
    return DEFAULT_PORT;
  }
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error(`PORT must be an integer from 1 to 65535, got "${value}"`);
  }
  return port;
}
```

`api/.env.example`: one comment line (`# Port of the API; the Vite proxy in web/ expects 3000`) and `PORT=3000`.

### Step 3. Health route (`src/routes/health.js`)

Export `healthRouter = Router()` with `GET /` answering `res.json({ status: "ok", uptimeSeconds: Math.floor(process.uptime()) })`. No database access (R3; readiness comes with `firestore-connection`).

### Step 4. Error middleware (`src/middleware/errors.js`)

`notFound` follows the API-6 snippet (`Route ${req.method} ${req.path} does not exist`; `req.path` is the full path at app level). `errorHandler` follows API-6 with three additions:

- a status outside 400–599 (or missing, or a thrown non-object) becomes 500;
- the two body-parser errors get fixed messages (API-4: short and safe), because the parser's own text echoes the request body and changes between Node versions;
- if the headers were already sent, it hands the error to Express's default handler (Express error-handling guide); this also uses `next`, so `no-unused-vars` stays quiet (R10).

```javascript
const CLIENT_MESSAGES = {
  "entity.parse.failed": "Request body is not valid JSON",
  "entity.too.large": "Request body is larger than 100 kB",
};

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }
  const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
  if (status >= 500) {
    console.error(error); // the stack trace goes only to the server log
    return res.status(500).json({ error: "Internal server error" });
  }
  res.status(status).json({ error: CLIENT_MESSAGES[error.type] ?? error.message });
}
```

Any 5xx is answered as a plain 500, so no internal message leaks.

### Step 5. App (`src/app.js`)

`export function createApp({ logRequests = true } = {})`. It does not import `config.js`: the app needs no configuration yet, so tests never depend on the environment (R11). Order matters:

1. `app.use(helmet())`: first, so 404, 413 and 500 responses carry the headers too (R7, SEC-7).
2. `if (logRequests) app.use(morgan("dev"))` (R8); morgan writes the line when the response finishes, so errors are logged too. Tests pass `{ logRequests: false }`.
3. `app.use(express.json({ limit: "100kb" }))` (R5). It runs before routing, so an invalid or oversized JSON body fails on any path; no POST route is needed.
4. `app.use("/api/health", healthRouter)`.
5. `app.use(notFound)`, then `app.use(errorHandler)` (API-6).

No CORS (SEC-8). Return `app`.

### Step 6. Server (`src/server.js`)

1. `loadConfig(process.env)` inside `try`/`catch`; on error, `console.error(error.message)` and `process.exit(1)`, so the message names `PORT` without a stack trace (R2).
2. `const server = createApp().listen(config.port, callback)`. Express 5 calls the callback with the listen error (for example `EADDRINUSE`): log it and exit 1; otherwise log `API listening on http://localhost:<port>/api`.
3. Shutdown (R9), adapted from the starter:

```javascript
const SHUTDOWN_TIMEOUT_MS = 10_000;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    console.log(`${signal} received, shutting down`);
    server.close(() => process.exit(0)); // Node 19+ also closes idle keep-alive connections
    // A request that never finishes must not keep the process alive.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  });
}
```

`process.once`: a second Ctrl+C gets Node's default behavior and ends the process at once.

### Step 7. Lint and format

`eslint.config.js`, flat config: `{ ignores: ["node_modules/", "coverage/"] }`, `js.configs.recommended`, `eslintConfigPrettier`, then the project block **after** it (eslint-config-prettier turns `curly` off): `languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: globals.node }`, rules `eqeqeq: ["error", "always"]`, `"prefer-const": "error"`, `"no-var": "error"`, `curly: ["error", "all"]` (R10, JS-10).

`.prettierrc.json`: `{}`. Prettier's defaults are double quotes, semicolons, trailing commas and LF, as the scope asks; the file exists so editors use Prettier's defaults instead of their own. `.prettierignore`: `package-lock.json`, `coverage/` (`node_modules` is ignored by default).

Run `npm --prefix api run format` once, then `lint` must report nothing.

### Step 8. Tests and commits

Write the tests below; commit in small steps (GIT-3): package and lint setup, app with health and errors, server entry point.

## Interfaces and data

| Method | Path | Request | Responses |
| --- | --- | --- | --- |
| GET | `/api/health` | none | 200 `{ "status": "ok", "uptimeSeconds": 12 }` |
| any | unknown path | none | 404 `{ "error": "Route GET /api/missing does not exist" }` |
| any | any | JSON body invalid / over 100 kB | 400 `{ "error": "Request body is not valid JSON" }` / 413 `{ "error": "Request body is larger than 100 kB" }` |
| any | any | handler fails | 500 `{ "error": "Internal server error" }` |

Every response carries helmet's headers. Signatures: `createApp({ logRequests = true } = {})` → Express app; `loadConfig(env)` → frozen `{ port }`, throws an `Error` naming `PORT`. Configuration: `PORT` (default 3000). Data model: none. Dependencies: express 5.3.0, helmet 8.3.0, morgan 1.12.1 (the one new runtime dependency); dev: eslint 10.16.0, @eslint/js 10.0.1, globals 17.15.0, prettier 3.10.2, eslint-config-prettier 10.1.9.

## Tests

`app.test.js` follows TEST-2 with `createApp({ logRequests: false }).listen(0)` in `before` and `server.close()` in `after` (R1). `errors.test.js` mounts `errorHandler` on a bare `express()` app with `app.get("/boom", async () => { throw new Error("secret detail") })`, which also checks that Express 5 forwards a rejected promise.

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/app.test.js` | `GET /api/health` on the port-0 server → 200, `status` `"ok"`, `Number.isInteger(uptimeSeconds) && uptimeSeconds >= 0`, header `x-content-type-options: nosniff` | R1, R3, R7 | new |
| T2 | `api/test/app.test.js` | `GET /api/missing` → 404, body exactly `{ error: "Route GET /api/missing does not exist" }`, `nosniff` header | R4, R7 | new |
| T3 | `api/test/app.test.js` | `POST /api/health`, `Content-Type: application/json`, body `{bad` → 400, body has a string `error` | R5 | new |
| T4 | `api/test/app.test.js` | `POST /api/health` with a valid JSON string of 101 kB (`JSON.stringify("x".repeat(101 * 1024))`) → 413, body has a string `error` | R5 | new |
| T5 | `api/test/errors.test.js` | `GET /boom` → 500, body exactly `{ error: "Internal server error" }`, response text contains neither `secret detail` nor `at `; `t.mock.method(console, "error", () => {})` is called once with the error | R6 | new |
| T6 | `api/test/config.test.js` | `loadConfig({})` and `loadConfig({ PORT: "" })` → port 3000; `loadConfig({ PORT: "8080" })` → 8080 | R2 | new |
| T7 | `api/test/config.test.js` | `assert.throws(() => loadConfig({ PORT: "abc" }), /PORT/)` | R2 | new |

Tests assert status codes and the fixed messages, never the parser's own text. No existing tests (the API is new).

Commands:

- `npm --prefix api ci` then `npm --prefix api test`, with no `api/.env`: all tests pass (R11).
- `npm --prefix api run lint`: no output at all, exit code 0 (R10).
- R8 (manual): copy `api/.env.example` to `api/.env`, run `npm --prefix api run dev`, then `curl -i http://localhost:3000/api/health`: 200 with the JSON above, and the terminal shows one line like `GET /api/health 200 1.234 ms - 40`.
- R9 (manual, Windows: SIGTERM cannot be caught there): with `npm --prefix api run dev`, Ctrl+C prints `SIGINT received, shutting down` and the prompt returns (cmd may ask "Terminate batch job (Y/N)?", which comes from npm's shell). For the exit code, run `node --env-file=.env src/server.js` in `api/` from PowerShell, press Ctrl+C, and `$LASTEXITCODE` prints `0`.
- R2 (manual): `PORT=abc` in `api/.env`, `npm --prefix api run dev` exits with `PORT must be an integer from 1 to 65535, got "abc"` and no stack trace.

task-doc-updates copies the R8, R9 and R2 steps into `README.md` (TEST-8).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None | | |

## Size

- Production code: about 140 lines in 10 files (`package.json` ~30, `config.js` ~20, `app.js` ~20, `health.js` ~10, `errors.js` ~25, `server.js` ~30, `eslint.config.js` ~20, the two Prettier files and `.env.example` ~5); new runtime dependencies: morgan (express and helmet: scaffold exception).
- Increment budget: fits, at the 10-file limit; add no further module.

## Risks

- `node --watch` in `dev` would sit between Ctrl+C and the shutdown handler (on Windows it kills the child without running handlers), so R9 could not be shown: `dev` has no watcher; a later task may add a separate `dev:watch` script. npm's wrapper sets its own exit code on Windows, so R9's exit code 0 is observed on the node process.
- Express 5 or body-parser changes the `error.type` values: T3 and T4 only check the status and that `error` is a string, so the tests stay valid and the fallback is `error.message`.
- `PORT=` in `.env` read as 0: handled by treating the empty string as unset (T6).
- Newer patch releases after 2026-12-03: the developer may take them (`npm view <package> version`) and notes it in `dev-log.md`.

## Changes since the previous version

None (first version).
