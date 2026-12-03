# Household Cleaning

A calm web app for the chores of a shared home: rooms and appliances from ready-made templates, chores with fixed or elastic recurrence, a daily plan that fits each member's time budget and a vacation mode, in Romanian and English. It is the final individual project for the TIC course. The product brief is in `docs/PRODUCT_BRIEF.md` and the plan in `docs/ROADMAP.md`; "Household Cleaning" is a working title.

## Features

| Feature | Interface | Since |
| --- | --- | --- |
| Health check: `{ "status": "ok", "uptimeSeconds": <integer> }`, without touching any database | `GET /api/health` | api-foundation |
| Errors as JSON `{ "error": "<message>" }`: 404 for unknown routes, 400 for invalid JSON, 413 for a JSON body over 100 kB, 500 for any unexpected error (the stack trace goes only to the server log) | every API route | api-foundation |
| Security headers (helmet) on every response and one log line per request (morgan, `dev` format) | every API route | api-foundation |

## Requirements

- Node.js 22 or newer, with npm
- Java (JDK 21), for the Firebase emulators (from `firestore-connection`)
- A Firebase project with Cloud Firestore and Authentication (Google sign-in) (from `firestore-connection` and the authentication tasks)
- Git and the GitHub CLI (`gh`), for the pull requests of the workflow

## Setup

The `web/` folder arrives with `web-foundation`; until then, install only the API.

```bash
npm --prefix api ci
cp api/.env.example api/.env      # PowerShell: Copy-Item api/.env.example api/.env
npm --prefix web ci               # from web-foundation on
```

## Configuration

| Setting | Meaning | Default |
| --- | --- | --- |
| `api/.env` | API settings, created from `api/.env.example` and read by `npm --prefix api run dev`; the file must exist | none |
| `PORT` (in `api/.env`) | port of the API, an integer from 1 to 65535; any other value stops the startup with a message naming `PORT`; the web app's proxy expects 3000 | 3000 |
| `GOOGLE_APPLICATION_CREDENTIALS` (in `api/.env`) | path of the service-account key, which stays outside the repository (from `firestore-connection`) | none |
| `web/.env.local` | Firebase web configuration, created from `web/.env.example` (from `web-foundation`) | none |

## Run

```bash
npm --prefix api run dev          # API on http://localhost:3000/api, with api/.env loaded
npm --prefix web run dev          # from web-foundation on
```

`npm --prefix api start` runs the API without loading `api/.env`. Ctrl+C stops the API cleanly: it prints `SIGINT received, shutting down`, closes the port and exits with code 0 (after 10 seconds it exits with code 1 if a request is still open).

## Test

```bash
npm --prefix api test                       # node:test; needs no api/.env
npm --prefix api run lint                   # ESLint and Prettier; prints nothing when all is well
npm --prefix api run format                 # rewrites the files in Prettier's format
npm --prefix web run test:unit -- --run     # from web-foundation on
```

### Manual checks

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
