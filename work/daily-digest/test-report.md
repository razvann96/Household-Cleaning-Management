---
task: daily-digest
artifact: test-report
round: 1
tested_commit: bf35216
verdict: pass            # pass | fail
---

# Test report: daily-digest, round 1

## Environment

- Node.js 24.15.0, npm `ci` installs; Windows 11 Pro (Git Bash); OpenJDK 21.0.13
- Firestore and Auth emulators (firebase-tools from `api/` dev dependencies), in memory, no import or export
- Push service: a local HTTPS fake (`https://localhost:8443`, self-signed certificate, `NODE_TLS_REJECT_UNAUTHORIZED=0`) that records requests; the payload was decrypted with `http_ece` and browser-side keys made for each subscription. No real push service was called

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build (`npm --prefix web run build`: OK) and test: API 217 passed, 0 failed, 0 skipped; web 249 passed, 0 failed, 0 skipped
- Lint (API and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`digest.test.js`: "isDigestDue is false one minute before …") | pass |
| T2 | yes (`digest.test.js`: two tests, "digestMessage counts …", "digestMessage returns null …") | pass |
| T3 | yes (`digest.test.js`: "startDigestScheduler runs on each tick …") | pass |
| T4 | yes (`digest-run.test.js`: "runDigest sends a due member one message …") | pass |
| T5 | yes (`digest-run.test.js`: "runDigest on a project without push subscriptions …", "runDigest sends nothing to an away member …") | pass |
| T6 | yes (`digest-run.test.js`: "runDigest deletes a subscription … (410) … (500)") | pass |
| T7 | yes (`config.test.js`: "loadConfig turns the digest scheduler on …", "loadConfig rejects DIGEST_SCHEDULER=on …") | pass |
| existing | `plan-api`, `plan-away-api`, `households`, `chores-write`, `me`, `me-export` | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R6 | T1, T5; E1, E7, E8, E16 | pass |
| R8 | T4; E5, E6, E14, E16 | pass |
| R9 | T2, T4; E2, E3, E4 | pass |
| R10 | T2, T5; E9 | pass |
| R11 | T6; E11, E13 | pass |
| R12 | T3, T7; S1–S8, E16 | pass |

## Exploratory checks

E1–E15: a script calling `runDigest` with the real `createPushSender` (fresh VAPID keys) on project `demo-digest-explore`; household zone Europe/Bucharest unless stated, test day 2026-12-10. S1–S8, E16–E17: `node src/server.js` on port 3999 against the emulators.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Run at 05:59Z (07:59 local), `digestTime` unset | no push, no `lastDigestDay` | 0 pushes, field unset | pass |
| E2 | Run at 06:00Z; ro member, 4 chores 10/10/5/5 min, the last `notify: "never"`, one without `notify` | decrypted payload: "3 treburi azi · 25 min", 3 titles, not the `never` one, `/today` | `{"title":"3 treburi azi · 25 min","body":"Praf, Vase, Gunoi","url":"/today","tag":"daily-digest"}` | pass |
| E3 | Same run, member with `locale: "en"` | "3 chores today · 25 min" | as expected, 1 push | pass |
| E4 | Headers of the push request | `TTL: 21600`, `Urgency: low`, `aes128gcm`, VAPID authorization | as expected | pass |
| E5 | Another run at 15:00Z the same day | no second push | still 1 push, `lastDigestDay` 2026-12-10 | pass |
| E6 | Three `runDigest` calls in parallel for a new due member | exactly one push (transaction) | 1 push | pass |
| E7 | America/New_York household, `digestTime` 07:30: runs at 12:29Z and 12:30Z | none, then one | 0, then 1; day 2026-12-10 | pass |
| E8 | `digestTime` 00:15, `lastDigestDay` 2026-12-10; runs at 22:10Z and 22:15Z (00:10 / 00:15 on 12-11 local) | none, then one with the local day | 0, then 1; day 2026-12-11 | pass |
| E9 | Member with no chores, due | no push, day stored | 0 pushes, day 2026-12-10 | pass |
| E10 | Members with a subscription but a missing household document, removed from `memberIds`, or empty `householdIds` | skipped, no error, no day stored | 0 pushes, no day, no log | pass |
| E11 | 4 devices; the fake answers 404, 410, 500, 201 | 404 and 410 deleted; 500 kept and logged without the endpoint; the 4th served | left `d2`, `d3`; log `Daily digest push failed for dead/d2: 500` | pass |
| E12 | `claimDigestDay` throws for one member | logged; the next member still gets the digest | `Daily digest failed for boom: store down`; next member 1 push | pass |
| E13 | Subscription whose endpoint refuses the connection (`https://localhost:1/…`) | kept, logged without the endpoint | kept; log `Daily digest push failed for down/d0: ` (empty reason, see known issues) | pass |
| E14 | A new process (as after an API restart) runs at 20:00Z the same day | nothing sent | 0 pushes | pass |
| E15 | That process runs at 06:00Z on 2026-12-11 | the next day's digest sent | 1 push, day 2026-12-11 | pass |
| S1 | `DIGEST_SCHEDULER=on`, no VAPID keys | exit 1 with the R12 message | `DIGEST_SCHEDULER=on needs VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT`, exit 1 | pass |
| S2 | `on`, public key only | exit 1 | `Set all of VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT or none of them`, exit 1 | pass |
| S3 | `DIGEST_SCHEDULER=yes` | exit 1 | `DIGEST_SCHEDULER must be on or off, got "yes"`, exit 1 | pass |
| S4 | `on`, malformed public key | exit 1, no stack | `Vapid public key should be 65 bytes long when decoded.`, exit 1 | pass |
| S5 | `on`, `VAPID_SUBJECT=admin` | exit 1, no stack | `Vapid subject is not a valid URL. admin`, exit 1 | pass |
| S6 | `on` with keys, no `FIREBASE_PROJECT_ID` | exit 1 | `DIGEST_SCHEDULER=on needs FIREBASE_PROJECT_ID`, exit 1 | pass |
| S7 | Keys set, `DIGEST_SCHEDULER` unset | no timer, server starts | only `API listening …` | pass |
| S8 | `DIGEST_SCHEDULER=off` | as S7 | as S7 | pass |
| E16 | Server `on` with keys for ~3 min; a member due now (`digestTime` 00:00) with a subscription to the fake | `Daily digest scheduler on`; one push at the first tick, none after, no error | log line; push at 06:33:22Z (first tick), none at the next 2 ticks; no error logged | pass |
| E17 | With E16's server: `GET /api/me`, `GET /api/me/export` (emulator token) after the digest; `GET …/plan/today`; plan route without a token | no `lastDigestDay` or endpoint in either response; plan 200 as before; 401 | `lastDigestDay` stored but absent from both; plan 200 with the chore; 401 | pass |

Not checked: the shutdown path (`stopDigest?.()` on SIGINT): Windows does not deliver the signal from `timeout`, so the server was stopped by killing the process. Not an acceptance criterion.

Cleanup: server, fake push service and emulators stopped (in-memory data gone); scripts, keys and certificate deleted.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A network error from the push service (connection refused, DNS, timeout) is logged with an empty reason: `Daily digest push failed for <uid>/<id>: `, since that error has no `statusCode` and an empty `message` (seen with connection refused; `error.code` may carry the reason). The subscription is kept, as R11 requires | low |

## Decision

Pass: continue with task-gitops.
