---
task: web-foundation
artifact: test-report
round: 1
tested_commit: ca4a7d7
verdict: pass            # pass | fail
---

# Test report: web-foundation, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300), Git Bash and PowerShell 5.1
- Vite 8.4.1 dev server on 5173, API (api-foundation, unchanged) on 3000 with a temporary `api/.env` from `api/.env.example`; no Firestore or emulators (not used yet; Java not installed)
- Browser: Playwright, Chromium, 360 × 740

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`): succeeded
- Test command: API 7 passed, 0 failed, 0 skipped; web 6 passed (3 files), 0 failed, 0 skipped; the process exits
- Lint command: exit 0, no findings from ESLint (API), oxlint, ESLint or `prettier --check` (web); `git status --porcelain` empty afterwards, no `.eslintcache`
- Build: succeeded; `HomeView` is its own chunk (1.42 kB)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | clean install, build, check E8 | pass |
| R2 | check E9 | pass |
| R3 | checks E1–E4 | pass |
| R4 | T1–T3 | pass |
| R5 | T4, T5, checks E4, E6, E7 | pass |
| R6 | T4 (`en`), T5 (`ro`), check E4 (`ro`) | pass |
| R7 | T6 | pass |
| R8 | lint command, `git status --porcelain` | pass |
| R9 | clean install, test command | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | both dev servers running; `curl -i http://localhost:5173/api/health` | the API's 200 JSON (README manual step 1) | 200 `{"status":"ok","uptimeSeconds":3}`, `application/json`, helmet headers | pass |
| E2 | `curl -i http://localhost:5173/api/missing` | the API's 404 passes through the proxy | 404 `{"error":"Route GET /api/missing does not exist"}` | pass |
| E3 | `POST` `{bad` with `Content-Type: application/json` to `http://localhost:5173/api/health` | the API's 400 passes through the proxy | 400 `{"error":"Request body is not valid JSON"}` | pass |
| E4 | browser at 360 × 740, open `http://localhost:5173/` | "Household Cleaning", "API-ul funcționează" with the uptime, `lang="ro"`, no horizontal scroll, no console warning (manual step 2) | as expected: "Pornit de 9 s"; scroll width 360; one `GET /api/health` 200; console: only Vite's debug lines | pass |
| E5 | `curl` `http://localhost:5173/` | `lang="ro"`, title "Household Cleaning" | as expected | pass |
| E6 | stop the API, reload `/` | "API-ul nu răspunde" (manual step 3) | "API-ul nu răspunde"; the proxy answers 502 `text/plain`; console: only the browser's "Failed to load resource … 502" | pass |
| E7 | start the API again, reload `/` | the page recovers | "API-ul funcționează / Pornit de 3 s" | pass |
| E8 | `git ls-files web/src` | none of create-vue's demo files | 11 files, none of `HelloWorld`, `TheWelcome`, `WelcomeItem`, `icons/`, `AboutView`, `counter`, `logo.svg` | pass |
| E9 | read `web/src/router/index.js` | `/` → `() => import("../views/HomeView.vue")` | as expected, one route | pass |
| E10 | README manual checks against `http://localhost:3000` (200, 404, 400, 413) | the documented answers; API unchanged | 200 with `nosniff`, 404, 400, 413 with the documented bodies; one log line each | pass |
| E11 | browser, open `http://localhost:5173/nope` | outside scope (no other pages yet); observed only | empty page, `[VUE_ROUTER_R0004] No match found for location "/nope"` warning | see known issues |
| E12 | README manual check: `PORT=abc` in a temporary `api/.env`, `npm --prefix api run dev` | `PORT must be an integer from 1 to 65535, got "abc"`, no stack trace, exit code 1 | as expected, exit code 1 | pass |
| E13 | README manual check: graceful shutdown with Ctrl+C in PowerShell | not run: needs an interactive SIGINT; `git diff main...HEAD -- api` is empty, so the API is unchanged since api-foundation | not run | not verified (no criterion of this task) |
| E14 | `npm audit` in `api/` and `web/` | no runtime vulnerability | 0 for runtime dependencies in both; 5 moderate in web dev dependencies | see known issues |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| An unknown path such as `/nope` shows an empty page; the router has no catch-all (not-found) route yet (web-layout-shell) | low |
| `npm audit` in `web/` reports 5 moderate advisories (`minimatch`, `glob`) in dev dependencies only, through `@vue/test-utils` → `js-beautify` → `editorconfig`/`glob`; the fix is a forced breaking upgrade; runtime dependencies have none | low |

## Decision

Pass: continue with task-gitops.
