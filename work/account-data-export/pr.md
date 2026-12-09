---
task: account-data-export
artifact: pr
branch: account-data-export
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/42
---

# feat(account-data-export): add GET /api/me/export

## Summary

A signed-in user can download all their own personal data as one JSON file through `GET /api/me/export` (GDPR Art. 20): the profile and, for each household that still lists them, its name, time zone, their role, the chores assigned to them, their completions (photo metadata only), their monthly minutes and the invites they created. No other member's data and no internal field leaves the API; nothing is written. Account deletion (`account-delete-api`) and the Settings UI (`account-data-ui`) follow.

## Changes

- `api/src/routes/me.js`: `GET /export`, answered as a download (`Content-Disposition: attachment; filename=household-cleaning-export-<UTC day>.json`, `Cache-Control: no-store`); 404 `Profile not found` before any other read; the private `householdEntry` helper checks membership first and picks only `id`, `name`, `timezone` and the caller's `role`.
- `api/src/db/households.js`: `listMemberCompletions` (`by.uid` + `doneAt` desc, existing composite index) and `listMemberMinutes` (a `FieldPath("minutes", uid)` mask, so other members' minutes are never read).
- `api/src/db/invites.js`: `listInvitesByCreator` (newest first, never `tokenHash`).
- `api/src/app.js`: `createMeRouter` receives `householdStore` and `inviteStore`.
- `api/test/me-export.test.js`: T1–T6, one test per requirement plus the 401 case.
- Size: 111 added and 2 removed production lines in 4 files; no new dependency, no new index, no data model change.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (there is no UI yet): start the emulators and the API, sign in, then call `GET /api/me/export` with the ID token, for example `curl -OJ -H "Authorization: Bearer <token>" http://localhost:3000/api/me/export`. Expected: the file `household-cleaning-export-<UTC day>.json` with only the caller's chores, completions, minutes and invites; no other member's uid or name, no `tokenHash`, `previous`, `applied`, `memberIds` or photo path. A user without a profile gets 404; a household that no longer lists the caller is left out; no token gives 401. The test report ran 14 such checks on seeded data (up to 230 completions, 70 KB in one answer), all pass.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 207, web 249, lint clean) |

## Tech debt

- None. Existing TD-read-api-F1 (chore records spread every stored field) also applies to the exported chores.

## Follow-ups

- account-delete-api: `DELETE /api/me` after a recent sign-in, with the leave rules (ownership transfer, chores to the pool, anonymized completions); invites the user created for a household they left still exist and are not exported.
- account-data-ui: Settings "Your data": download the export and delete the account.
- ical-feed: household ICS export and the personal iCal feed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnyWtfbmtBrf4LeQHCk
