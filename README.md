# Household Cleaning

A calm web app for the chores of a shared home: rooms and appliances from ready-made templates, chores with fixed or elastic recurrence, a daily plan that fits each member's time budget and a vacation mode, in Romanian and English. It is the final individual project for the TIC course. The product brief is in `docs/PRODUCT_BRIEF.md` and the plan in `docs/ROADMAP.md`; "Household Cleaning" is a working title.

## Features

| Feature | Interface | Since |
| --- | --- | --- |
| None yet; the increments are planned in `docs/ROADMAP.md` | | |

## Requirements

- Node.js 22 or newer, with npm
- Java (JDK 21), for the Firebase emulators
- A Firebase project with Cloud Firestore and Authentication (Google sign-in)
- Git and the GitHub CLI (`gh`), for the pull requests of the workflow

## Setup

The `api/` and `web/` folders arrive with the first two roadmap items.

```bash
npm --prefix api ci
npm --prefix web ci
```

## Configuration

| Setting | Meaning | Default |
| --- | --- | --- |
| `api/.env` | API settings, created from `api/.env.example`; `GOOGLE_APPLICATION_CREDENTIALS` holds the path of the service-account key, which stays outside the repository | none |
| `web/.env.local` | Firebase web configuration, created from `web/.env.example` | none |

## Run

```bash
npm --prefix api run dev
npm --prefix web run dev
```

## Test

```bash
npm --prefix api test
npm --prefix web run test:unit -- --run
```

## Development workflow

Every change goes through the phases in `AGENTS.md`. The files of a task are in `work/<slug>/` while it is open and in `work/done/<slug>/` after it is finished.

With Claude Code, start `claude` in the repository folder and run one phase per session:

1. `/task-scoping` proposes the next item of `docs/ROADMAP.md`; answer its questions and confirm the scope.
2. `/clear`, then `/task-planning`; go on the same way with `/task-plan-critique`, `/task-development`, `/task-code-review`, `/task-testing`, `/task-gitops` and `/task-doc-updates`. Every phase ends with `Next: <phase>`.
3. Read the pull request, merge it with `gh pr merge --merge --delete-branch`, then run `git switch main` and `git pull`.

The skills live in `.agents/skills/`, copied unchanged from [agent-assisted-development-workflow](https://github.com/or-mihai-or-gheorghe/agent-assisted-development-workflow). `.claude/skills/` holds one pointer per skill for Claude Code, because symbolic links need extra rights on Windows. To update the skills, pull the template and copy its `.agents/` folder again.
