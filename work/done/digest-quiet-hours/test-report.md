---
task: digest-quiet-hours
artifact: test-report
round: 1
tested_commit: 291a6cb
verdict: pass            # pass | fail
---

# Test report: digest-quiet-hours, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, firebase-tools 15.38.1, Windows 11 Pro; Firestore, Auth and Storage emulators in memory (project `demo-household-cleaning`), catalog seeded; API started with `node src/server.js` and the `.env.example` values as environment variables (no `api/.env`), `DIGEST_SCHEDULER` off

## Automated tests

- Clean install (`npm ci` in both parts), build (succeeded) and test command: API 234 passed, 0 failed, 0 skipped; web 249 passed, 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`me.test.js`: "PATCH /api/me stores quiet hours across midnight …") | pass |
| T2 | yes (`me.test.js`: "PATCH /api/me rejects invalid quiet hours …") | pass |
| T3 | yes (`digest.test.js`: "isDigestDue holds the digest back while … inside quiet hours …") | pass |
| T4 | yes (`digest.test.js`: "isDigestDue is false one minute before …", unchanged) | pass |
| T5 | yes (`digest-run.test.js`: "runDigest holds back a member inside quiet hours …") | pass |
| moved (F1) | yes (`digest-run-empty.test.js`: "runDigest on a project without push subscriptions …") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R5 | T1, checks E2–E4, E9–E12 | pass |
| R5a | T2, checks E5–E7 | pass |
| R7 | T3, T5, checks D1, D3, D4, D6 | pass |
| R7a | T4, check D2 | pass |

## Exploratory checks

E checks: curl against the running API with a temporary Auth emulator user; the stored document read through the Firestore emulator REST API. D checks: a short script that set the profile through `PATCH /api/me`, cleared `lastDigestDay`, then called `runDigest` with the real stores, a fake sender and a fixed `now`; household `Europe/Bucharest` (studio template, created through `POST /api/households`), one push subscription through `POST /api/me/push-subscriptions`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | PATCH `quietHours` 22:00–07:00 before `PUT /api/me` | 404, nothing created | 404 `Profile not found` | pass |
| E2 | PATCH `quietHours` 22:00–07:00 (crosses midnight) | 200 with `quietHours`; stored as map | 200; stored `{ from: "22:00", to: "07:00" }` | pass |
| E3 | GET `/api/me` | returns `quietHours` | returned | pass |
| E4 | PATCH `quietHours` 12:00–14:00 with `digestTime` 08:30 | both stored | both in response and document | pass |
| E5 | PATCH `from` "24:00", "7:00", only `from`, extra key, string, array, `from` = `to`, numbers, `{}`, `true` (10 requests) | 400 `fields.quietHours` each, nothing written | 400 with the `quietHours` message each; document still 12:00–14:00 | pass |
| E6 | PATCH valid `quietHours` with `digestTime` "25:00" | 400 `fields.digestTime`, nothing written | 400 `digestTime`; `quietHours` unchanged | pass |
| E7 | PATCH `{ "foo": 1 }` | 400 `fields.body` naming `quietHours` | "Give timeBudget, locale, digestTime, away or quietHours" | pass |
| E8 | PATCH without token / with a bad token | 401 | 401 `Authentication required` / `Invalid or expired token` | pass |
| E9 | PATCH `quietHours: null` | 200 without `quietHours`; field deleted, `digestTime` kept | as expected | pass |
| E10 | GET `/api/me` after clearing | no `quietHours` | none | pass |
| E11 | PATCH `quietHours: null` again (already unset) | 200 | 200 | pass |
| E12 | GET `/api/me/export` with quiet hours set | profile includes `quietHours` | included | pass |
| D1 | digest 08:00, quiet 22:00–09:00; runs at 08:00, 08:59, 09:00, 09:01 local | 08:00 and 08:59: unclaimed, no push; 09:00: claimed, one push; 09:01: none | as expected (push "2 chores today · 10 min") | pass |
| D2 | digest 08:00, quiet cleared; runs at 07:59, 08:00 | 07:59 unclaimed; 08:00 claimed, one push | as expected | pass |
| D3 | digest 13:00, same-day quiet 12:00–14:00; runs at 13:00, 14:00 | 13:00 held; 14:00 sent | as expected | pass |
| D4 | digest 08:00, quiet 12:00–14:00; run at 08:00 | sent (window later in the day) | sent | pass |
| D5 | digest 23:00, quiet 22:00–07:00; runs at 23:00, 23:59, 07:00 next day | no digest that day (scope's known limitation) | unclaimed, no push at all three | pass |
| D6 | digest 08:00, quiet 00:00–08:00; run at 08:00 | sent (`to` exclusive) | sent | pass |

Manual checks in `README.md`: none covers this task (API only; the Settings UI is unchanged, `daily-digest-ui`), so none was run. Temporary data was in-memory emulator data, gone when the emulators stopped; the push subscription was deleted through the API first.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A quiet window from before the digest time past midnight (digest 23:00, quiet 22:00–07:00) skips that day's digest (scope; confirmed by D5) | low |

## Decision

Pass: continue with task-gitops.
