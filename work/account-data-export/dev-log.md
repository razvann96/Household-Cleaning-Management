---
task: account-data-export
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: account-data-export

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Store reads"

- Commit: `2a1c838` feat(account-data-export): add member completions, minutes and creator invites reads
- Changes: `api/src/db/households.js`: `listMemberCompletions` (`by.uid` equality + `doneAt` desc, through `toCompletionRecord`) and `listMemberMinutes` (`select(new FieldPath("minutes", uid))`, non-number entries dropped); `api/src/db/invites.js`: `listInvitesByCreator` (`createdBy.uid` equality, newest first, `householdId` + `toInvite`)
- Decisions: none beyond the plan's snippets
- Tests: none in this commit (the plan puts them in step 4); the existing suite passes
- Review focus: the nested `FieldPath` mask in `listMemberMinutes` (other members' minutes are never read); `listInvitesByCreator` returns `householdId` to the route, never `tokenHash`
- Deviation from the plan: none

## Increment 2: plan steps "2. Wiring" and "3. The route"

- Commit: `05493a7` feat(account-data-export): add GET /api/me/export
- Changes: `api/src/app.js`: `createMeRouter` receives `householdStore` and `inviteStore`; `api/src/routes/me.js`: `GET /export` and the private `householdEntry` helper
- Decisions: the per-entry invites are an explicit pick `{ id, createdBy, createdAt, expiresAt }` instead of the rest-destructuring `({ householdId, ...invite })`, which ESLint `no-unused-vars` rejects; same output, and it follows API-9
- Tests: see increment 3
- Review focus: profile read first and the 404 before any other read (R4); the membership check before any household subcollection read (R5); `members` never passed on, only `members[uid].role`; `Cache-Control: no-store`
- Deviation from the plan: steps 2 and 3 in one commit, since the wiring alone changes no behavior; no impact

## Increment 3: plan step "4. Tests"

- Commit: `709815e` test(account-data-export): cover the data export route
- Changes: `api/test/me-export.test.js`: new, fixture with `set` (idempotent) and own IDs, two app instances (real stores and `{}` stores)
- Decisions: the `Content-Disposition` check accepts the file name with or without quotes: Express (`content-disposition`) quotes it only when needed and sends `filename=household-cleaning-export-2026-12-09.json`; T3 also checks that the stored photo `path` (`photos/…`) never appears
- Tests: T1 status, download headers, `exportedAt`, profile with preferences and away, one entry with role `owner`; T2 only A's chore, completion (photo metadata), minutes `[{ 2026-12, 30 }]` and invite, no `export-b` or `Bianca` in the raw body; T3 no `tokenHash`, `previous`, `applied`, `memberIds`, `photos/`, no profile `createdAt`; T4 404 on the app with empty stores; T5 C gets `households: []`; T6 401 without a token
- Review focus: T2 proves the nested field mask works on the emulator (the plan's fallback was not needed); T4 relies on `{}` stores throwing on any extra read
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 207 passed, 0 failed; web 249 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Start the emulators and both apps (`AGENTS.md`), sign in, then call `GET /api/me/export` with the ID token (there is no UI yet: `account-data-ui`); the browser or `curl -OJ` saves `household-cleaning-export-<UTC day>.json`.
- A user without a profile gets 404; a household that no longer lists the user is left out.
- Production needs the existing `by.uid` + `doneAt` composite index; the emulator does not enforce it.
- Production code: 111 added and 2 removed lines in 4 files (plan estimate ~85), no dependency.
