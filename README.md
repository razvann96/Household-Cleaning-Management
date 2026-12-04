# Household Cleaning

A calm web app for the chores of a shared home: rooms and appliances from ready-made templates, chores with fixed or elastic recurrence, a daily plan that fits each member's time budget and a vacation mode, in Romanian and English. It is the final individual project for the TIC course. The product brief is in `docs/PRODUCT_BRIEF.md` and the plan in `docs/ROADMAP.md`; "Household Cleaning" is a working title.

## Features

| Feature | Interface | Since |
| --- | --- | --- |
| Health check: `{ "status": "ok", "uptimeSeconds": <integer> }`, without touching any database | `GET /api/health` | api-foundation |
| Errors as JSON `{ "error": "<message>" }`: 404 for unknown routes, 400 for invalid JSON, 413 for a JSON body over 100 kB, 500 for any unexpected error (the stack trace goes only to the server log) | every API route | api-foundation |
| Security headers (helmet) on every response and one log line per request (morgan, `dev` format) | every API route | api-foundation |
| Home page that calls the API's health check and shows "checking", "API is working" with the uptime, or "API unreachable" | `http://localhost:5173/` | web-foundation |
| Language switcher: RO and EN buttons in a header above every page; the texts change without a reload, `<html lang>` follows the language, and the choice is saved in the browser (`localStorage`, key `household-cleaning.locale`) for the next visit. Romanian when nothing valid is saved; with storage blocked the switch still works for the visit | header of every page | web-i18n |
| Development proxy: the web dev server forwards `/api` to the API on port 3000, so the browser stays on one origin and the API needs no CORS | `http://localhost:5173/api/*` | web-foundation |

## Requirements

- Node.js 22.18 or a later 22.x, or 24.12 or newer, with npm (the range in `web/package.json`)
- Java (JDK 21), for the Firebase emulators (from `firestore-connection`)
- A Firebase project with Cloud Firestore and Authentication (Google sign-in) (from `firestore-connection` and the authentication tasks)
- Git and the GitHub CLI (`gh`), for the pull requests of the workflow

## Setup

```bash
npm --prefix api ci
cp api/.env.example api/.env      # PowerShell: Copy-Item api/.env.example api/.env
npm --prefix web ci
```

## Configuration

| Setting | Meaning | Default |
| --- | --- | --- |
| `api/.env` | API settings, created from `api/.env.example` and read by `npm --prefix api run dev`; the file must exist | none |
| `PORT` (in `api/.env`) | port of the API, an integer from 1 to 65535; any other value stops the startup with a message naming `PORT`; the web app's proxy expects 3000 | 3000 |
| `GOOGLE_APPLICATION_CREDENTIALS` (in `api/.env`) | path of the service-account key, which stays outside the repository (from `firestore-connection`) | none |
| `web/.env.local` | Firebase web configuration, created from `web/.env.example` (from `auth-web-google`) | none |

## Run

```bash
npm --prefix api run dev          # API on http://localhost:3000/api, with api/.env loaded
npm --prefix web run dev          # web app on http://localhost:5173, /api proxied to the API on port 3000
```

Start the API first: the web app's home page asks it whether it answers. `npm --prefix web run build` builds the web app into `web/dist/`.

`npm --prefix api start` runs the API without loading `api/.env`. Ctrl+C stops the API cleanly: it prints `SIGINT received, shutting down`, closes the port and exits with code 0 (after 10 seconds it exits with code 1 if a request is still open).

## Test

```bash
npm --prefix api test                       # node:test; needs no api/.env
npm --prefix api run lint                   # ESLint and Prettier; prints nothing when all is well
npm --prefix api run format                 # rewrites the files in Prettier's format
npm --prefix web run test:unit -- --run     # Vitest, runs once and exits
npm --prefix web run lint                   # oxlint, ESLint and prettier --check; changes no file
npm --prefix web run format                 # rewrites the web files in Prettier's format
```

### Manual checks

#### Web app

With `npm --prefix api run dev` and `npm --prefix web run dev` running:

1. Open `http://localhost:5173/api/health`: the API's 200 JSON `{"status":"ok","uptimeSeconds":...}` comes through the proxy.
2. Open `http://localhost:5173/`: "Household Cleaning" and "API-ul funcționează" with "Pornit de ... s"; no horizontal scroll at 360 px.
3. Stop the API and reload: "API-ul nu răspunde" (the proxy answers 502 with a plain-text body). Start the API again and reload: the page recovers.
4. With empty browser storage, RO is pressed. Click EN: the texts switch to English without a reload and `<html lang="en">`. Reload: still English. Click RO: back to Romanian.
5. In DevTools → Application → Local Storage, set `household-cleaning.locale` to `fr` and reload: the page starts in Romanian.
6. At 360, 768 and 1440 px the header stays on one line, without horizontal scroll, and the buttons are 44 px high; Tab reaches RO, then EN, and Enter switches the language.

#### API

Start the API with `npm --prefix api run dev`, then, from Git Bash (in PowerShell, write `curl.exe`):

```bash
# 200 {"status":"ok","uptimeSeconds":...} with X-Content-Type-Options: nosniff; the API terminal shows one line such as "GET /api/health 200 2.232 ms - 33"
curl -i http://localhost:3000/api/health
# 404 {"error":"Route GET /api/missing does not exist"}
curl -i http://localhost:3000/api/missing
# 400 {"error":"Request body is not valid JSON"}
curl -i -X POST -H "Content-Type: application/json" -d "{bad" http://localhost:3000/api/health
# 413 {"error":"Request body is larger than 100 kB"}
node -e "process.stdout.write(JSON.stringify({ x: 'x'.repeat(101 * 1024) }))" | curl -i -X POST -H "Content-Type: application/json" --data-binary @- http://localhost:3000/api/health
```

- Invalid configuration: set `PORT=abc` in `api/.env` and run `npm --prefix api run dev`: it prints `PORT must be an integer from 1 to 65535, got "abc"`, without a stack trace, and exits with code 1. Set `PORT=3000` again afterwards.
- Graceful shutdown: in PowerShell, in `api/`, run `node --env-file=.env src/server.js` and press Ctrl+C: it prints `SIGINT received, shutting down`, and `$LASTEXITCODE` then prints `0`. Git Bash's terminal may end node without running the handler, so check the exit code from PowerShell. Under `npm --prefix api run dev` the shutdown is the same, but npm sets its own exit code and `cmd` may ask `Terminate batch job (Y/N)?`. Windows cannot send SIGTERM to the process, so only SIGINT can be checked there.

## Development workflow

Every change goes through the phases in `AGENTS.md`. The files of a task are in `work/<slug>/` while it is open and in `work/done/<slug>/` after it is finished.

With Claude Code, start `claude` in the repository folder and run one phase per session:

1. `/task-scoping` proposes the next item of `docs/ROADMAP.md`; answer its questions and confirm the scope.
2. `/clear`, then `/task-planning`; go on the same way with `/task-plan-critique`, `/task-development`, `/task-code-review`, `/task-testing`, `/task-gitops` and `/task-doc-updates`. Every phase ends with `Next: <phase>`.
3. Read the pull request, merge it with `gh pr merge --merge --delete-branch`, then run `git switch main` and `git pull`.

The skills live in `.agents/skills/`, copied unchanged from [agent-assisted-development-workflow](https://github.com/or-mihai-or-gheorghe/agent-assisted-development-workflow). `.claude/skills/` holds one pointer per skill for Claude Code, because symbolic links need extra rights on Windows. To update the skills, pull the template and copy its `.agents/` folder again.
