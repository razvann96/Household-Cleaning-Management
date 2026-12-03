---
task: api-foundation
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/1
---

# Documentation update: api-foundation

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: health route, JSON errors, security headers and request logs; Setup: `api/` only, `.env` copied from `.env.example`; Configuration: `PORT` row, later settings marked with their task; Run: `start` without `.env`, Ctrl+C shutdown; Test: lint and format commands; new "Manual checks" (curl for 200/404/400/413, `PORT=abc`, Ctrl+C exit code) | `plan.md` (Tests), `test-report.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | "API modules" table (`app.js`, `server.js`, `config.js`, `routes/`, `middleware/`); middleware order in "Main flow"; decisions D7–D11 (morgan, hand-parsed config, fixed error messages, no `--watch`, Prettier) | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 1 `api-foundation` done, with the pull request; no follow-ups (none in `scope.md`, no placeholders in `plan.md`) | `scope.md`, `plan.md`, `pr.md` |
| `docs/TECH_DEBT.md` | added TD-api-foundation-F1 (4xx without a message answers `{}`) | `review.md` F1 |
| `docs/KNOWN_ISSUES.md` | added KI-api-foundation-1 (non-object JSON body named "not valid JSON") | `test-report.md` |

## Proposed standards changes

- API-6: the error-handler snippet answers 4xx with `error.message`, which for body-parser errors echoes the request body, and answers `{}` when the message is empty. Proposal: show fixed messages for the parser errors (`entity.parse.failed`, `entity.too.large`) and a fallback message, as `api/src/middleware/errors.js` does. For the user to decide; `docs/standards/` is unchanged.

The task files move to `work/done/api-foundation/` in the same commit.
