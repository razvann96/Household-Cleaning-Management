---
task: daily-digest
artifact: critique
round: 2
plan_version: 2
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: daily-digest, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | scope v2: R6 (T1, T4, T5), R8 (T4), R9 (T2, T4), R10 (T2, T5), R11 (T6), R12 (T3, T7, manual check) |
| One logical increment; existing behavior keeps working | pass | the plan route body moves into `loadTodayPlan` unchanged (`households.js:518-565`); `plan-api`, `plan-away-api` guard it (TEST-7); `dueState` is used only by `withDue` (`:14`, `:93`), so its import goes with the move; the scheduler starts only from `server.js` (API-7) |
| Within the increment budget (files, lines, dependencies) | pass | 7 code files + `package.json` and `.env.example`; one dependency (`web-push` 4.0.0). My estimate is ≈300–320 changed lines (`db/users.js` ~45, `digest/run.js` ~75 with comments), slightly above the plan's 290 but within "about 300" |
| Testable: essential tests mapped to requirements, commands given | pass | fake `send`; own project `demo-digest-run` works because `node --test` runs each file in its own process and `getApp` keeps one app per process (`db/firestore.js:20`); `mock.timers` covers `setInterval` on Node ≥ 22 |
| Concise: under about 200 lines, snippets only for critical parts | pass | 155 lines; snippets only for the claim transaction and the due check |
| Follows `docs/standards/` (rule IDs) | pass | API-7, API-9, SEC-6, SEC-10, SEC-11, DATA-5, TEST-4, TEST-7 exist and apply as cited |
| Consistent with `docs/ARCHITECTURE.md` | pass | D83 (last of `householdIds`), D112 (`digestTime`); `DEFAULT_DIGEST_TIME = "08:00"` matches `web/src/memberPreferences.js:9` |
| No over-engineering | pass | no extra layers; `loadTodayPlan` without an optional-profile branch |
| Placeholders recorded, with what removes them | pass | TD-daily-digest-1..3 with their follow-ups and the read count |
| Snippets correct and secure | fail | see C1. Otherwise verified: `getMemberHousehold` → `{ household: { timezone, … }, isMember }`; `toChoreRecord` spreads the stored chore, so `title`, `minutes` and `notify` reach the plan entries (`packChores` keeps `...chore`); an away day gives `chores: []` (`plan.js:126-134`); `digestTime` is validated as `HH:MM` (`validation/users.js:36`), so the text compare holds; `user(uid)` exists inside `createUserStore` |
| Risks identified | pass | claim before read and send, sleeping host, capability URLs, no allow-list yet, collection-group index |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 2 (`listPushTargets`), Tests | `Firestore.getAll()` throws with zero references (`validateMinNumberOfArguments('Firestore.getAll', …, 1)`, `@google-cloud/firestore/build/src/index.js:1082`). Until `push-subscriptions-api`, no subscription exists (TD-daily-digest-3), so with `DIGEST_SCHEDULER=on` every run would reject and the scheduler would log an error each minute; the plan's manual check ("keeps running") would show it. No test runs `runDigest` with no subscriptions. | In `listPushTargets`, return `[]` when the collection-group query is empty, before `getAll`. Add the case to the manual check (scheduler on, no subscriptions → no error log), or fold an empty-project `runDigest` call into T5 if it costs no more than a line. |

## Suggestions

- `server.js`: with `DIGEST_SCHEDULER=on` and no `FIREBASE_PROJECT_ID`, every run fails on `getDb` and logs each minute; `loadConfig` could also reject that combination with the R12 error.
- Size: the estimate is close to the limit; keep comments in `run.js` and `db/users.js` short, and count the moved lines on both sides again in `dev-log.md`.

## Decision

changes-requested: C1. Run task-planning again.
