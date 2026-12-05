---
task: auth-api
artifact: review
round: 1
plan_version: 2
reviewed_commit: 256fa92    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: auth-api, round 1

## Reviewed

- `git diff main...256fa92`: 23 files, +1002 / -66 lines (production: 12 files under `api/src`, `package.json`, `.env.example`, +278 / -27; 10 source files; no new dependency)
- build: none (API only); test: 50 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f77d4f3` | 1. Auth from the one app | conforms; `getDb` calls `getApp` before `db ??=`, so the project-ID check still runs with a cached database (justified deviation from the plan's one-liner) |
| 2 | `80dfbb9` | 8. Token command (+ step 9 configuration) | conforms; guards run before any SDK call; `getUser` before sign-in. T9 unknown-uid moved to `seed-demo.test.js`: justified (sign-in creates users in the default project) |
| 3 | `fa5e8fa` | 2. authenticate, 3. Users storage, 4. `/api/me`, `/api/me` part of 6 | conforms; non-`auth/` errors rethrown (Express 5 → 500); no `undefined` written; `PUT` ignores the body; `createdAt` never returned |
| 4 | `cbf853c` | 7. Demo members in Auth and users | conforms; Auth guard third keeps old guard tests valid; update-then-create is idempotent (T6). See F4 |
| 5 | `d962346` | 5. Membership, household part of 6 | conforms; `requireAuth` mounted before the router, so 401 precedes any read; `memberIds` stays in `db/households.js`. See F1 |

Regrouping of steps into increments is recorded in `dev-log.md` (GIT-3) and every plan step has an increment.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `api/src/db/users.js:21` | `upsertProfile` refreshes `displayName`, but the copy in `households/{id}.members[uid].name` for the user's `householdIds` is not updated. No effect today: only the seed writes households, from the same name | DATA-8 | When households get real members (`households-write-api`), update the member name copies in the same transaction, or record in `docs/ARCHITECTURE.md` that `members[uid].name` is a household-specific name. Accepted as debt |
| F2 | minor | `api/src/middleware/auth.js:15` | With `FIREBASE_AUTH_EMULATOR_HOST` set, `verifyIdToken` accepts unsigned tokens. Nothing stops the API from starting with that variable and a non-`demo-` project; only the `.env.example` comment and `npm start` not loading `.env` protect production | SEC-2 | Later: refuse to start (or fail `loadConfig`) when the Auth emulator host is set for a project without `demo-`. Accepted as debt |
| F3 | nit | `api/src/middleware/auth.js:3` | `BEARER` matches the scheme case-sensitively; RFC 7235 schemes are case-insensitive. Firebase clients send `Bearer`, so no impact | SEC-4 | None required |
| F4 | nit | `api/src/seed/demo.js:49` | The log says "1 members" for the studio | JS-1 | None required |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; `TODO(TD-read-api-1)` and `TODO(TD-seed-data-1)` removed)
- Accepted as debt in this review: F1, F2 (task-doc-updates records them in `docs/TECH_DEBT.md`)

## Decision

Approved: continue with task-testing. Note for testing: `dev-log.md` reports one unexplained failing first run at `fa5e8fa`; run the suite more than once, and exercise the `api/.env` path (`FIREBASE_AUTH_EMULATOR_HOST` in `.env`), which the automated checks did not cover.
