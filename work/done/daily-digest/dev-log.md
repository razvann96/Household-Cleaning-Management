---
task: daily-digest
artifact: dev-log
plan_version: 3
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: daily-digest

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Shared plan loader"

- Commit: `e850839` refactor(plan): move the today plan reads into a shared loader
- Changes: `api/src/todayPlan.js`: new; `withDue` moved unchanged (exported) and `loadTodayPlan` with the route's former body; `api/src/routes/households.js`: imports both, the plan route calls `loadTodayPlan`, `buildPlan` and `dueState` imports dropped
- Decisions: the route's comment on the default budget moved to `loadTodayPlan`'s header
- Tests: none new; `plan-api`, `plan-away-api`, `households`, `chores-write`, `calendar-api` pass unchanged (TEST-7)
- Review focus: the moved body is the same code (`git diff -M` shows it line for line)
- Deviation from the plan: none

## Increment 2: plan step "2. Storage"

- Commit: `ac9dd8c` feat(digest): read push targets and claim the digest day in the user store
- Changes: `api/src/db/users.js`: `listPushTargets`, `deletePushSubscription`, `claimDigestDay`
- Decisions: `lastDigestDay` is `null` in a target when unset; `subscriptions` hold only `{ id, endpoint, keys }` (no `createdAt`)
- Tests: covered by T4–T6 (increment 4), which run these against the emulator
- Review focus: the empty-result guard before `getAll`; the claim transaction (DATA-5); `lastDigestDay` kept out of `toProfile` (API-9)
- Deviation from the plan: none

## Increment 3: plan step "3. Digest logic, pure"

- Commit: `10d820f` feat(digest): decide when a digest is due and build its message
- Changes: `api/src/digest/digest.js`: `localTime`, `isDigestDue` (with `TODO(TD-daily-digest-1)`), `digestMessage`
- Decisions: `minutes ?? 0` in the sum, as `buildPlan` does, so one bad document cannot make the title `NaN`
- Tests: T1 (`digest.test.js`): Bucharest 05:59Z not due, 06:00Z due with day `2026-12-10`, unset `digestTime` as 08:00; T2, split in two tests: ro and en titles, body and `url`; `[]` → `null`
- Review focus: Romanian plural forms (`Intl.PluralRules("ro")`: one/few/other)
- Deviation from the plan: none

## Increment 4: plan step "4. Run, sender, scheduler"

- Commit: `2f69558` feat(digest): send the daily digest by web push on a minute timer
- Changes: `api/src/digest/run.js`: `runDigest` (with a private `digestFor` per member), `createPushSender`, `startDigestScheduler`; `api/package.json`, lock: `web-push` 4.0.0 exact
- Decisions: per-member work in `digestFor` (JS-4); constants for TTL, timeout and the gone status codes (404, 410)
- Tests: T3 (`digest.test.js`, `mock.timers`): a tick runs, a tick during a pending run is skipped, a rejected run is logged and the timer keeps going; `digest-run.test.js` on project `demo-digest-run`: T5a empty project → resolves, no send; T4 due member with 3 chores, one `never` → one message `"2 treburi azi · 20 min"` with 2 titles, a second run sends nothing, `lastDigestDay` stored; T5b away member → no send, day stored; member with digest time 10:00 → no send, no day; T6 410 → subscription deleted, 500 → kept
- Review focus: the claim before the plan read and the send (plan Risks); logs carry only uid, subscription ID and `statusCode` or `message`, never the error object or endpoint (SEC-10); `npm audit --omit=dev`: 0 vulnerabilities
- Deviation from the plan: test setup writes households directly with the Admin SDK, as `plan-away-api.test.js` does, instead of "through the store" (`createHousehold` builds rooms and chores from the catalog); T5 is two tests: the empty-project run first in the file, the away/early case after T4. Subscriptions are deleted with `t.after` (critique suggestion), so a failed test does not affect the next ones

## Increment 5: plan step "5. Configuration and start-up"

- Commit: `d9a1774` feat(digest): start the digest scheduler from the configuration
- Changes: `api/src/config.js`: `push` (all three VAPID values or none), `digestScheduler` (`on`/`off`), the two R12 checks; `api/src/server.js`: builds the sender and the stores and starts the scheduler inside a `try`, `stopDigest?.()` in the signal handler; `api/.env.example`: the four variables, commented out, with the key command
- Decisions: `let stopDigest` at module level (critique suggestion); a partial VAPID set → `"Set all of VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT or none of them"`; any other `DIGEST_SCHEDULER` value → an error naming the value
- Tests: T7 (`config.test.js`, two tests): on with keys and project ID → `true` and `push`; unset → `false`, `null`; on without keys, on without project ID, one key only → each throws its message
- Review focus: `process.exit(1)` on a key error happens before `listen`
- Deviation from the plan: none

## Increment 6: tech-debt marker

- Commit: `acbf309` chore(digest): mark the per-minute read of all push targets as tech debt
- Changes: `api/src/db/users.js`: `TODO(TD-daily-digest-2)` on `listPushTargets`
- Decisions: TD-daily-digest-3 has no code to mark (nothing stores subscriptions)
- Tests: none (comment only)
- Review focus: none
- Deviation from the plan: none

## Size

Production code, `api/src` and configuration, against the base `4433f83`:

| File | Added | Removed | Plan |
| --- | --- | --- | --- |
| `todayPlan.js` | 65 | 0 | ~55 |
| `routes/households.js` | 8 | 54 | ~5 / ~50 |
| `db/users.js` | 46 | 0 | ~45 |
| `digest/digest.js` | 59 | 0 | ~45 |
| `digest/run.js` | 112 | 0 | ~70 |
| `config.js` | 44 | 1 | ~25 |
| `server.js` | 25 | 0 | ~14 |
| `package.json`, `.env.example` | 9 | 1 | ~7 |

7 code files, 9 files with the configuration. Moved lines (≈50) counted on both sides: ≈415 lines with comments and blanks, ≈365 without; counting the move once: ≈365 and ≈315. The plan estimated ≈300 on the both-sides count.

Deviation from the plan: about 100 lines over the estimate, mostly comments, Prettier line breaks and the per-member `digestFor` helper in `run.js`. The user accepted it as a deviation (2026-12-10); no code was trimmed.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 217 passed, 0 failed; web 249 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Manual check done with the emulators (port 3999, keys from `generateVAPIDKeys`): `DIGEST_SCHEDULER=on` with the keys → `Daily digest scheduler on`, then 130 s with no error logged and no subscriptions; on without keys → exit 1 with the R12 message; a malformed key → exit 1 with web-push's one-line message; unset → no digest log.
- `npx --prefix api web-push generate-vapid-keys` prints a key pair; put it in `api/.env` only.
- No route stores a subscription (TD-daily-digest-3): to see a send, write `users/{uid}/pushSubscriptions/{id}` `{ endpoint, keys }` in the emulator, as `digest-run.test.js` does; a real push needs a real browser subscription.
- `npm audit` lists 18 findings, all in development dependencies (`firebase-tools`); production dependencies: 0.
