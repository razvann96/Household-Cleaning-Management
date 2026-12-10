---
task: daily-digest
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: daily-digest, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R4, R6, R8–R12 mapped to T1–T12; R5 and R7 split as the scope's Impact line allows (TD-daily-digest-1) |
| One logical increment; existing behavior keeps working | pass | the plan route moves into `loadTodayPlan` unchanged; `plan-api`, `plan-away-api` tests guard it (TEST-7); the scheduler is off unless `DIGEST_SCHEDULER=on` |
| Within the increment budget (files, lines, dependencies) | fail | see C1; one dependency (`web-push` 4.0.0 exists, `type: module`, checked with `npm view`) |
| Testable: essential tests mapped to requirements, commands given | pass | fake `send`, own project ID for `digest-run.test.js` (TEST-4, as `catalog-empty.test.js`); `config.test.js` has no whole-object assertion, so new keys break nothing |
| Concise: under about 200 lines, snippets only for critical parts | pass | 202 lines; snippets only for the transaction, the host check and the due check |
| Follows `docs/standards/` (rule IDs) | pass | API-5, API-9, SEC-2, SEC-5, SEC-6, SEC-9, SEC-10, SEC-11, DATA-1, DATA-5, TEST-4, TEST-7 exist and are applied as cited; `201` + `Location` per `api.md` |
| Consistent with `docs/ARCHITECTURE.md` | pass | D83 (last of `householdIds`), D112 (`digestTime`), D149 (export lists specific data; subscriptions not added) |
| No over-engineering | pass | the 10-device cap and key-length checks protect data and the push sender; no extra layers |
| Placeholders recorded, with what removes them | pass | TD-daily-digest-1..3 with their follow-ups |
| Snippets correct and secure | pass | transaction reads before its write; host suffix check rejects `evilfcm…` and `….evil.net`; `"HH:MM"` text compare is valid for the validated format; verified: `getMemberHousehold`, `dayKey`, `withDue` (also used by the chores list), chore `title` ≤ 80 and `notify` default `digest`, `packChores` keeps whole chores, `firestore.rules` match only chores and completions, `DEFAULT_DIGEST_TIME = "08:00"` in `memberPreferences.js`, `api/.env.example` exists |
| Risks identified | pass | claim-before-send, sleeping host, unknown push host, capability URLs, collection-group index |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size, Files | Over the increment budget (`AGENTS.md`). The plan's own figure, 335 lines, counts the ≈45 moved lines only once; this repository counts moved code on both sides (`chore-form-more-options` review, F5), so the plan says ≈380. My per-file estimate at the repo's comment density is higher still (`db/users.js` ~75, `digest/run.js` ~75, `config.js` ~30, `routes/push.js` ~45): ≈420 changed lines. The Files table has 12 rows against 10. The Size fallback lets development drop R1–R4 at ~350 lines, but the scope authorizes only the R5 + R7 split; a further split cannot be decided during development. | Decide the split in the plan, with a rebuilt size under ~300 changed lines and 10 files. The natural cut: subscriptions (R1–R4: `routes/push.js`, `validation/push.js`, save/delete store methods, `app.js` mount, ≈140 lines) become their own task, e.g. `push-subscriptions-api`, while this task keeps the digest (R6, R8–R12), with test-written subscriptions (already foreseen in the plan). Because requirements leave the task, the scope needs a confirmed version 2 first: run task-scoping (the user confirms), then task-planning. Remove the development-time fallback. |

## Suggestions

- TD-daily-digest-2: give the number. Each minute reads every subscription, profile and household: four members with two devices each is about 23 000 reads a day, a large part of the free Firestore quota. Worth stating so `deploy` sizes it (or skip households not yet due by grouping targets per household).
- Risks: the claim comes before `loadTodayPlan`, so a failed read also loses the day, not only a failed send; say so.
- Step 6: say what the per-member `catch` logs (uid and `error.message` or `statusCode`), so an unexpected `WebPushError`, which carries the endpoint, is never logged whole (SEC-10).
- T6 overlaps T9/T10 on R6 and R8; T6 could keep only the edge cases (05:59Z/06:00Z, unset time), the emulator tests the rest.
- The `web-push` named exports (`setVapidDetails`, `sendNotification`, `WebPushError`) were checked by the planner in the packed source; `npm view` here confirmed only the version and `type: module`.

## Decision

changes-requested: C1. Revise the scope (task-scoping, user confirmation) for the split, then run task-planning again.
