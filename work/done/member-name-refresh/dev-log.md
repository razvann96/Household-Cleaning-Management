---
task: member-name-refresh
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: member-name-refresh

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. The households helper"

- Commit: `7d81f62` feat(households): add in-transaction member name refresh
- Changes: `api/src/db/households.js`: new export `refreshMemberNameInTransaction(tx, projectId, uid, householdIds, name)` after `addMemberInTransaction`, as in the plan snippet
- Decisions: the plan's "relies on `members[uid]` always existing" moved into the comment, so the assumption is visible at the code
- Tests: none new in this commit (the helper has no caller yet); existing API suite 263/263
- Review focus: `FieldPath("members", uid, "name")` updates only the name (role untouched); `snapshot.get(path)` on a member without an entry would be `undefined` and get written, which the `memberIds` check plus the join/leave/remove invariant rule out
- Deviation from the plan: none

## Increment 2: plan step "2. Call it from `upsertProfile`"

- Commit: `2c5226a` feat(me): refresh the member name in households on sign-in
- Changes: `api/src/db/users.js`: imports the helper, calls it in the existing-profile branch before `tx.update(ref, fresh)` with `snapshot.get("householdIds") ?? []` and `name ?? email`; method comment mentions DATA-8. `api/test/me-member-name.test.js`: new, T1–T3
- Decisions: tests T1–T3 are committed here rather than with step 1, since they go through `PUT /api/me` and need the call site; T2 also asserts the response `displayName` is `null`, proving the emulator token really had no `name` claim after `updateUser(uid, { displayName: null })` (no fallback to deleting the property was needed)
- Tests: T1: owner of one household and member of another are renamed with role and the other member unchanged; a stale household (caller not in `memberIds`) gets no entry; a deleted household ID does not fail the sign-in (200). T2: without a name claim the member name becomes the e-mail. T3: a household already holding the current name keeps its `updateTime`
- Review focus: the import cycle `users.js` ↔ `households.js` (no top-level use of the other's exports; the whole suite loads both through `app.js` and passes); read-before-write order inside the transaction
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test (API): `npm --prefix api test` | 266 passed, 0 failed |
| test (web): `npm --prefix web run test:unit -- --run` | 1st run 516 passed, 7 failed; 2nd run 519 passed, 4 failed; failing files (`householdExit.spec.js`, `sessionExit.spec.js`) pass 10/10 alone. Timeouts (15 s) under the parallel run; `web/` is unchanged from `main`, so pre-existing and not caused by this task |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Reproduce: sign in, create or join a household, change the Google account name (in the Auth emulator: `updateUser`), sign in again; `GET /api/households/:id` shows the new name under `members`.
- A user without a display name appears with their e-mail, as at join time.
- For task-doc-updates: the web unit suite is flaky under the full parallel run (above), not yet in `docs/KNOWN_ISSUES.md`.
