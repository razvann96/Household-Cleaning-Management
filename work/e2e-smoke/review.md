---
task: e2e-smoke
artifact: review
round: 1
plan_version: 1
reviewed_commit: 48a8656    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: e2e-smoke, round 1

## Reviewed

- `git diff main...48a8656`: 13 files, +571 / -3 lines (code: `web/package.json`, `web/package-lock.json`, `web/playwright.config.js`, `web/e2e/smoke.spec.js`, `web/eslint.config.js`, `web/.gitignore`, `web/vite.config.js`; `docs/standards/testing.md` from the user's TEST-1 amendment, which the scope requires)
- build: ok; test: 456 passed (API 207, web 249 in 34 files, none from `e2e/`), 0 failed; lint: no problems
- `test:e2e` not rerun: unchanged since the dev log's 5 passing runs (rule 8); task-testing runs it

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6167437` | 1. Dependency and script | conforms: exact `1.65.2`, in-memory emulators (no `--import`/`--export-on-exit`), lock committed |
| 2 | `3ac8f8d` | 2. Playwright config | conforms; `cwd` via `import.meta.dirname` (critique suggestion); explicit env keeps both `.env` files out (R6) |
| 3 | `ac09b10` | 3. The spec | conforms to R2–R5 and TEST-4/TEST-6; two deviations justified in the dev log and in code comments: the auth emulator at `localhost:9099` for the browser only, and `server.warmup` in `web/vite.config.js` (dev server only, all views are flat in `src/views/`) |
| 4 | `5e8a428` | 4. Lint and ignores | conforms; see F2 |
| 5 | `a4a1eea` | 5. Run | conforms; R1 port checks and R6 check recorded; `TODO(TD-e2e-smoke-1)` added, see F1 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/e2e/smoke.spec.js:16` | The popup sign-in loads `apis.google.com`, unpkg and Google Fonts, so the e2e test needs the Internet. R2 requires the real popup and the scope rejects a test-only sign-in, so this cannot be fixed inside this task | TEST-5 | none now: accepted as debt (TD-e2e-smoke-1); task-doc-updates lists it in `docs/KNOWN_ISSUES.md` with the setup notes |
| F2 | nit | `web/eslint.config.js:15` | `blob-report/` is in `.gitignore` but not in `globalIgnores`; the `list` reporter never writes it, so there is no effect today | | none: accepted |
| F3 | nit | `web/e2e/smoke.spec.js:51` | A run that crosses midnight (Europe/Bucharest) between check-off and reload could fail; noted in the dev log | | none: accepted; task-doc-updates may list it with F1 |

## Previous findings

None (first round).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-e2e-smoke-1, a limitation; no placeholders)
- Accepted as debt in this review: F1 (TD-e2e-smoke-1), F2, F3

## Decision

Approved: no blockers or majors; continue with task-testing.
