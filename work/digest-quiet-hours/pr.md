---
task: digest-quiet-hours
artifact: pr
branch: digest-quiet-hours
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/46
---

# feat(digest): hold the daily digest back during the member's quiet hours

## Summary

A member can store quiet hours in their profile through `PATCH /api/me` (`quietHours: { from: "HH:MM", to: "HH:MM" }`, may cross midnight; `null` clears them), and the daily digest is held back until they end, so no push arrives in the member's quiet time. Without quiet hours the digest is due exactly as before. Resolves TD-daily-digest-1; the Settings fields come with `daily-digest-ui`.

## Changes

- `api/src/validation/users.js`: `checkQuietHours` (type check before the pattern through `checkDigestTime`, exactly the keys `from` and `to`, `from` different from `to`, a rebuilt object; `null` clears); `quietHours` accepted by `parsePatchMeBody`, and named in the empty-body message.
- `api/src/db/users.js`: `toProfile` picks `quietHours` explicitly, so `GET`/`PUT`/`PATCH /api/me` and the export return it when set; `updateProfile` turns `null` into a field delete for both clearable fields (`away`, `quietHours`).
- `api/src/digest/digest.js`: `inQuietHours` (`from` inclusive, `to` exclusive, `from` after `to` crosses midnight); `isDigestDue` takes `quietHours` and is not due inside the window, so the digest goes out when it ends; the `TODO(TD-daily-digest-1)` marker is removed.
- `api/src/digest/run.js`: passes `profile.quietHours`; "not due" returns before the day is claimed, so a held-back digest stays unclaimed.
- Tests: `api/test/me.test.js` (store, return, clear; six invalid shapes refused with nothing written), `api/test/digest.test.js` (window across midnight and a same-day window), `api/test/digest-run.test.js` (a member inside quiet hours gets nothing and the day stays unclaimed); the empty-project test moves unchanged to `api/test/digest-run-empty.test.js` with its own project ID (TD-daily-digest-F1).
- Size: 4 production files, about 55 changed lines; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix api run lint && npm --prefix web run lint
```

Manual checks (from the test report, with the emulators; API only, no UI yet):

- `PATCH /api/me` with `{ "quietHours": { "from": "22:00", "to": "07:00" } }` answers 200 and `GET /api/me` returns it; `{ "quietHours": null }` removes it from the profile and the stored document.
- A bad time (`"24:00"`, `"7:00"`, numbers), a missing or extra key, a string, an array, `{}` or `from` equal to `to` answers 400 with `fields.quietHours`, and nothing is written.
- With digest 08:00 and quiet 22:00–09:00 (Europe/Bucharest), runs at 08:00 and 08:59 send nothing and leave the day unclaimed; the run at 09:00 sends the digest. A same-day window (12:00–14:00) does not hold an 08:00 digest; quiet 00:00–08:00 does not hold it either (`to` exclusive).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None added. Resolved: TD-daily-digest-1 (quiet hours in `isDigestDue`), TD-daily-digest-F1 (the empty-project test on its own project).
- Accepted review nits: a 119-character comment line in `api/src/db/users.js:95`; the comment in `api/test/push-api.test.js:10-11` still names the resolved TD-daily-digest-F1.
- Known issue (low): a quiet window from before the digest time past midnight (digest 23:00, quiet 22:00–07:00) skips that day's digest, as agreed in the scope.

## Follow-ups

- daily-digest-ui: the quiet-hours fields in Settings, with the rest of the browser side.
- notification-daily-cap (v2): a system cap once a second kind of push exists.
