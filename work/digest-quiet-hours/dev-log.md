---
task: digest-quiet-hours
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: digest-quiet-hours

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Validation"

- Commit: `44f89b4` feat(users): validate quiet hours in the profile patch
- Changes: `api/src/validation/users.js`: `checkQuietHours` after `checkAway`; `quietHours` in `parsePatchMeBody`, its comment and the empty-body message; `api/test/me.test.js`: user `QUIETER`, T2
- Decisions: a separate test user `me-quieter`, so the quiet-hours tests share no state with the digest-time and away tests (TEST-4)
- Tests: T2: six invalid shapes (bad time, non-string time, missing key, extra key, string, `from` equal to `to`) answer 400 with `fields.quietHours`; the stored document is unchanged
- Review focus: `checkDigestTime` runs before `from !== to`, so the comparison only sees valid strings; `null` handled before the object check
- Deviation from the plan: T2 also has the non-string case the critique suggested

## Increment 2: plan step "2. Storage"

- Commit: `898de88` feat(users): store quiet hours and clear them with null
- Changes: `api/src/db/users.js`: module-level `CLEARABLE`, `pickQuietHours`, `quietHours` in `toProfile`, generalised `null` → `FieldValue.delete()` in `updateProfile`, comments; `api/test/me.test.js`: T1
- Decisions: none
- Tests: T1: PATCH 22:00–07:00 returns it, GET returns it; `null` removes it from both responses and from the stored document
- Review focus: `updateProfile` writes; a `null` on a non-clearable key is still written as is (validation never lets one through); existing away test still covers `away: null`
- Deviation from the plan: none

## Increment 3: plan step "3. Due check"

- Commit: `cd2ec61` feat(digest): hold the digest back during quiet hours
- Changes: `api/src/digest/digest.js`: `inQuietHours` (not exported), `isDigestDue` takes `quietHours`, `TODO(TD-daily-digest-1)` removed; `api/test/digest.test.js`: T3
- Decisions: none
- Tests: T3: quiet 22:00–09:00, digest 08:00, Bucharest: 08:00 and 08:59 not due, 09:00 due; 12:00–14:00 does not hold 08:00. T4 (existing due test without `quietHours`) unchanged and passing
- Review focus: the midnight-crossing branch (`from > to`); `to` exclusive
- Deviation from the plan: none

## Increment 4: plan step "4. Run"

- Commit: `696a283` feat(digest): pass the member's quiet hours to the due check
- Changes: `api/src/digest/run.js`: `quietHours: profile.quietHours`; `api/test/digest-run.test.js`: T5
- Decisions: none
- Tests: T5: member with quiet 08:00–10:00 at 09:00 local gets nothing and `lastDigestDay` stays unset
- Review focus: "not due" returns before `claimDigestDay`, so the day stays unclaimed
- Deviation from the plan: none

## Increment 5: plan step "5. Tests" (F1)

- Commit: `acc4c90` test(digest): run the empty-project digest test on a project of its own
- Changes: `api/test/digest-run.test.js`: empty-project test and its "First in the file" comment removed; `api/test/digest-run-empty.test.js`: the same test, project `demo-digest-run-empty`, own stores, `after(() => closeDb())`, inline fake sender, the "Multiple projectIds" comment
- Decisions: the fake sender is inlined (four lines) rather than shared through a helper, as only this test needs it
- Tests: the moved test, same assertion (`sent` is empty)
- Review focus: `api/test/push-api.test.js:10-11` still names TD-daily-digest-F1 as the reason it avoids `demo-digest-run`; left unchanged (outside the plan); task-doc-updates or a later task may reword it
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 234 passed, 0 failed; web 249 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeded |

## Notes for testing

- API only; no UI yet (`daily-digest-ui`). Use `PATCH /api/me` with `{ "quietHours": { "from": "22:00", "to": "09:00" } }`, or `null` to clear; `GET /api/me` shows it.
- The digest check uses the current household's time zone; with digest 08:00 and quiet 22:00–09:00 the digest goes out at 09:00 local.
- Known limitation (scope): a window from before the digest time past midnight (digest 23:00, quiet 22:00–07:00) skips that day's digest.
