# AGENTS.md

Instructions for the coding agent working in this repository: Claude Code, which finds the workflow skills through `.claude/skills/`, or Antigravity CLI (`agy`), which reads `.agents/skills/`.

## Project

Household Cleaning (working title): a calm web app for the chores of a shared home. It reminds people of the rare jobs they forget, fits a daily plan into each member's time budget and speaks Romanian and English. A Vue 3 single-page app in `web/` (create-vue, Vue Router, Pinia) calls an Express 5 REST API in `api/`, which stores the data in Cloud Firestore through the Firebase Admin SDK; users sign in with Google through Firebase Authentication. It is the final individual project of the TIC course. Read `README.md`, `docs/ARCHITECTURE.md` and the product brief `docs/PRODUCT_BRIEF.md` first; the brief, in Romanian, is the source of the features and of their phases (MVP, v2, v3).

In the app, a chore is a household job (`/chores`); in the workflow below, a task is a change to this repository.

All code, comments, documents and commit messages are in English; `docs/PRODUCT_BRIEF.md` stays in Romanian. User-facing text is in Romanian (default) and English.

Reference code: the pre-course starter of this repository (October 2026: Express, Firestore, Vue, Tailwind, i18n, PWA) is kept on the local branch `starter`, which is never pushed. A task may port code from it (`git show starter:<path>`); ported code goes through the same phases, standards and budget as new code.

## Commands

The workflow skills use these commands by name. Run install first in a new checkout and whenever the dependencies change. The API commands exist from `api-foundation` on, the web commands from `web-foundation` on; until then, run only the part that exists.

| Name | Command | Notes |
| --- | --- | --- |
| install | `npm --prefix api ci && npm --prefix web ci` | installs the versions in each `package-lock.json`; `npm --prefix <part> install <package>@<version>` adds a dependency |
| build | `npm --prefix web run build` | builds the web app; the API is plain JavaScript, with no build step |
| test | `npm --prefix api test && npm --prefix web run test:unit -- --run` | API: `node:test`, from `firestore-connection` on inside `firebase emulators:exec` with the Firestore and Auth emulators; web: Vitest. Runs without interaction and exits |
| e2e | `npm --prefix web run test:e2e` | from `e2e-smoke` on: one Playwright journey in headless Chromium, inside `firebase emulators:exec` (in memory), with the API and the web dev server started by Playwright; needs `npx --prefix web playwright install chromium` once, Internet access and free ports 3000, 5173, 8080, 9099, 9199; not part of `test` |
| lint | `npm --prefix api run lint && npm --prefix web run lint` | ESLint (plus oxlint in `web/`); must report nothing |
| start | `npm --prefix api run dev` and `npm --prefix web run dev` | the API on `PORT` (3000), with `.env` loaded; the web app on 5173, with a proxy from `/api` to the API |

Configuration comes from environment variables. The API reads `api/.env` in development (`node --env-file=.env`, created from `api/.env.example`): `PORT`, the Firebase project ID and `GOOGLE_APPLICATION_CREDENTIALS`, the path of the service-account key, a file kept outside the repository. Tests and local development use the emulators instead (`FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST`), which need Java (JDK 21). The web app reads the Firebase web configuration from `web/.env.local` (created from `web/.env.example`). Never commit `.env` files, service-account keys or `node_modules`.

## Git

- Base branch: `main`. The skills call it `<base>`.
- Code commits follow `docs/standards/`. Task files are committed as `docs(<slug>): …`.
- The user merges each pull request with `gh pr merge --merge --delete-branch` (no squash, so the phase commits stay in the history), then runs `git switch main` and `git pull`.
- The course checks the GitHub history: every stage in `docs/ROADMAP.md` has at least one commit, and the pushes fall on at least five different days.

## Project documents

| Document | Content | Written by |
| --- | --- | --- |
| `README.md` | what the software does, how to install, run and test it | task-doc-updates |
| `docs/ARCHITECTURE.md` | components, data model, decisions | task-doc-updates |
| `docs/ROADMAP.md` | planned and finished increments | task-doc-updates |
| `docs/TECH_DEBT.md` | open shortcuts and placeholders | task-doc-updates |
| `docs/KNOWN_ISSUES.md` | known bugs and limitations | task-doc-updates |
| `docs/standards/*.md` | coding standards, with rule IDs | humans only |
| `docs/PRODUCT_BRIEF.md` | the product brief: features, phases, open questions (in Romanian) | humans only |

## Workflow

Every change is a task. task-scoping chooses its slug (kebab-case, for example `user-registration`) and creates a branch with the same name and the directory `work/<slug>/`. When the task is finished, task-doc-updates moves the directory to `work/done/<slug>/`.

A task goes through eight phases. Each phase is a skill in `.agents/skills/` and runs in a new agent session. In Claude Code, the phases are the commands `/task-scoping` … `/task-doc-updates`, and a new session starts with `/clear`.

| # | Skill | Reads | Writes | Continue when |
| --- | --- | --- | --- | --- |
| 1 | task-scoping | the user, project documents, the web | `scope.md` | the user confirms the scope |
| 2 | task-planning | `scope.md`, `critique.md`, documents, code | `plan.md` | always |
| 3 | task-plan-critique | `plan.md`, `scope.md`, documents, code | `critique.md` | verdict `approved` |
| 4 | task-development | approved `plan.md`, findings | code, tests, `dev-log.md`, `tech-debt.md` | tests pass |
| 5 | task-code-review | diff, `plan.md`, `dev-log.md`, `tech-debt.md` | `review.md` | verdict `approved` |
| 6 | task-testing | `scope.md`, `plan.md`, the running software | `test-report.md` | verdict `pass` |
| 7 | task-gitops | all task files, git | `pr.md`, pushed branch, pull request | branch pushed |
| 8 | task-doc-updates | all task files, project documents | project documents, `docs-update.md`; moves the task to `work/done/` | the user merges |

Loops: critique `changes-requested` goes back to task-planning; review `changes-requested` or test `fail` goes back to task-development, then to task-code-review again.

## Rules for every phase

1. One phase per session. Read this file, then the skill, then only the inputs the skill lists.
2. After task-scoping, every phase works on the task of the current branch: the slug is the branch name and the task files are in `work/<slug>/`. On `<base>`, or when that directory does not exist, stop and ask the user to switch to the task's branch. If only `work/done/<slug>/` exists, the task is closed: to change it, move the directory back (`git mv work/done/<slug> work/<slug>`), commit, and run the phase the change needs, usually task-development.
3. Write task files from the skill's template, in `assets/`. Keep the frontmatter; never edit a file that belongs to another phase.
4. Check the preconditions first. If one fails, stop and say what is missing.
5. When information is missing, ask the user; do not invent requirements.
6. Commit your phase's output on the task branch, adding each file explicitly (`git add <file>`). Only task-gitops and task-doc-updates push.
7. Keep task files short and precise: tables instead of prose, no text copied from other files (except in `pr.md`, which must stand alone). `scope.md` fits on about one page; `plan.md` stays under about 200 lines.
8. Check in proportion to the change: do not rerun a passing check without a change in between; no mutation testing and no prototypes of the planned code.
9. End with the next step, in the form `Next: <skill>`.

## Increment budget

A task is one logical increment: testable on its own, and every existing test still passes.

- At most about 300 changed lines of production code and 10 files; tests, documents and generated files such as lock files do not count.
- At most one new runtime dependency; development tools, such as a linter, do not count. Exception: the two scaffold tasks add their framework's core dependencies: `api-foundation` adds `express` and `helmet`; `web-foundation` adds `vue`, `vue-router` and `pinia`, and the files generated by create-vue do not count.
- Tests are essential, not exhaustive: one test for the success path of each requirement, plus one for each error case that protects security or data. A requirement usually needs one to three tests.

Larger work is split. A part that is not implemented yet is replaced by an explicit placeholder (a stub, a fake adapter, seeded dummy data, a monkey patch in tests), marked in code with `TODO(TD-<slug>-<n>)` and recorded in `work/<slug>/tech-debt.md`.
