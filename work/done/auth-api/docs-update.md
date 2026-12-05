---
task: auth-api
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/10
---

# Documentation update: auth-api

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: authentication, `GET`/`PUT /api/me`, token command rows; read routes for members only (401/404/403); demo data with Auth users, profiles and the third guard; Rooms and Room pages in error state (KI-auth-api-1). Requirements: real project from `auth-web-google`. Configuration: `FIREBASE_AUTH_EMULATOR_HOST` row, project ID must match the emulators. Run: Rooms pages note. Manual checks: household curls with tokens, 401 and 403 cases, profile checks, seed output with members, web check 9 | `scope.md` (R1–R7), `plan.md` (Risks), `test-report.md` |
| `docs/ARCHITECTURE.md` | Modules: `app.js`, `db/firestore.js` (`getAuthClient`, `ID_PATTERN`), `routes/` (`me.js`), `middleware/` (`auth.js`), new `db/users.js`, `seed/` (`demo.js`, `token.js`), `db/households.js` (`getMemberHousehold`), `routes/households.js` (`requireMember`). Data model: users written, User fields. Main flow: the API's auth path. Decisions D42–D46 | `scope.md` (Options), `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 10 done with PR 10; its text corrected: `PUT /api/me` creates the profile (the scope rejected a creating `GET`), and "replaces the demo household" replaced by what shipped (demo members in Auth, token command). Item 11 gains `PUT /api/me` at sign-in and closing KI-auth-api-1. No new follow-ups | `scope.md` (Options, Follow-ups), `pr.md` |
| `docs/TECH_DEBT.md` | TD-read-api-1 and TD-seed-data-1 resolved; added TD-auth-api-F1 (`households-write-api`) and TD-auth-api-F2 (no task named; `deploy` at the latest); line numbers of TD-read-api-F1 and TD-seed-data-F1 updated | `tech-debt.md`, `review.md` (F1, F2) |
| `docs/KNOWN_ISSUES.md` | Added KI-auth-api-1 (web pages get 401) and KI-auth-api-2 ("1 members"); KI-read-api-1 closed | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/auth-api/` in the same commit.
