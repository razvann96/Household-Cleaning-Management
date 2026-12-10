---
task: daily-digest
artifact: pr
branch: daily-digest
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/44
---

# feat(digest): send each member a daily digest by web push

## Summary

The API sends each member who has a stored push subscription one calm web push a day, at their `digestTime` (08:00 when unset) in their current household's time zone, listing that day's plan in their language (Romanian or English) and opening `/today`. An empty or away day sends nothing; dead subscriptions (404, 410) are removed. A minute timer in the API process runs only with `DIGEST_SCHEDULER=on` and VAPID keys set. Storing subscriptions (`push-subscriptions-api`), quiet hours (`digest-quiet-hours`) and the browser side (`daily-digest-ui`) are follow-ups, so outside tests nothing is sent yet.

## Changes

- `api/src/todayPlan.js` (new), `api/src/routes/households.js`: the Today plan's reads move unchanged from the plan route into a shared `loadTodayPlan`, with `withDue`, so the digest and `GET .../plan/today` compute the same plan.
- `api/src/db/users.js`: `listPushTargets` (one collection-group read of `users/{uid}/pushSubscriptions`, `[]` when empty), `deletePushSubscription`, and `claimDigestDay`, a transaction on `users/{uid}.lastDigestDay` so a member gets at most one digest a day, also across restarts or parallel runs. `lastDigestDay` is not returned by `/api/me` or the export.
- `api/src/digest/digest.js` (new, pure): `isDigestDue` (local time against `digestTime`, local day against `lastDigestDay`), `digestMessage` (title such as "3 treburi azi · 25 min" / "3 chores today · 25 min" with Romanian plural forms, up to 5 chore titles, `url: "/today"`; chores with `notify: "never"` left out).
- `api/src/digest/run.js` (new): `runDigest` (claim, plan, send, per member; one member's error never stops the others; logs carry only uid, subscription ID and status code, never the endpoint), `createPushSender` (`web-push`, TTL 6 h, low urgency, 10 s timeout), `startDigestScheduler` (minute timer that skips a tick while a run is in flight).
- `api/src/config.js`, `api/src/server.js`: `DIGEST_SCHEDULER` (`on`/`off`) and the VAPID trio (all or none); `on` without keys or without `FIREBASE_PROJECT_ID` stops start-up with a clear message; the timer stops on shutdown. No timer starts in tests.
- `api/package.json`, lock: runtime dependency `web-push` 4.0.0 (exact); `api/.env.example`: the four variables, commented out, with the key generation command.
- Size: 9 production files, ≈415 changed lines with the ≈50 moved lines counted on both sides (≈365 counting the move once); over the ≈300 estimate, accepted by the user.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual checks (from the test report, with the emulators):

- `npx --prefix api web-push generate-vapid-keys`, put the keys, `VAPID_SUBJECT` and `DIGEST_SCHEDULER=on` in `api/.env`, then `npm --prefix api run dev`: logs `Daily digest scheduler on` and runs with no error logged.
- `DIGEST_SCHEDULER=on` without keys, with only one key, with a malformed key or without `FIREBASE_PROJECT_ID`: exit 1 with a one-line message; `DIGEST_SCHEDULER` unset or `off`: no timer.
- To see a send, write `users/{uid}/pushSubscriptions/{id}` `{ endpoint, keys }` in the emulator, as `api/test/digest-run.test.js` does; the test report checked the decrypted payload, headers, time zones (Bucharest, New York, after midnight), parallel runs, restarts and 404/410/500 answers against a local fake push service.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 3 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- TD-daily-digest-1: no quiet hours in `isDigestDue`; removed by `digest-quiet-hours`.
- TD-daily-digest-2: each minute's run reads every subscription, its user and household (≈16 reads a minute for 4 members with 2 devices, ≈23 000 a day); sized or reworked in `deploy`.
- TD-daily-digest-3: nothing stores a push subscription yet, so the digest sends nothing outside tests; removed by `push-subscriptions-api`, then `daily-digest-ui`.
- Known issue (low): a network error from the push service (connection refused, DNS, timeout) is logged with an empty reason; the subscription is kept, as required.

## Follow-ups

- push-subscriptions-api: VAPID public-key route, save and delete a subscription, push-host allow-list.
- digest-quiet-hours: `quietHours` in `PATCH /api/me` and the hold-back in the due check.
- daily-digest-ui: Settings switch, permission, subscribe and unsubscribe, service-worker push and click handlers.
