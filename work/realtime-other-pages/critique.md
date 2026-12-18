---
task: realtime-other-pages
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: realtime-other-pages, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1/T1; R2 Step 2/T2; R3 Step 3/T3–T4; R4–R6 Steps 4, 6/T5, T7, T8; R7 Step 5/T5, T7, T8; R8 T5–T6; R9 T9 |
| One logical increment; existing behavior keeps working | pass | Today keeps its keys, test id and behaviour; `useLivePlan` keeps its four watch sources |
| Within the increment budget (files, lines, dependencies) | pass | My count: 10 production files (the `git mv` counts as one), about 100–130 lines; no dependency. At the file limit; the R6 fallback is stated |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T9 mapped; test, lint, build, e2e and a two-session manual check |
| Concise: under about 200 lines, snippets only for critical parts | pass | 172 lines; snippets only for the listener branch, `refresh()` and the wrappers |
| Follows `docs/standards/` (rule IDs) | pass | SEC-11/12 kept (read only, no recursive wildcard); TEST-5 mocks; VUE-1 overrun of `RoomView.vue` (about 210) recorded as tech debt, as the scope allows |
| Consistent with `docs/ARCHITECTURE.md` | pass | Same pattern as D121–D125; the D102 counter is copied; the D122 change is left for the document phase |
| No over-engineering | pass | One generic watcher and two thin wrappers replace a copy; no extra options |
| Placeholders recorded, with what removes them | pass | None; the VUE-1 debt has its removal (move the appliance chips out) |
| Snippets correct and secure | pass | `onSnapshot` on a plain collection reference works; `load()`/`reset()` bump `latest`, so an old answer or one from another household never lands; `refresh()` never rejects |
| Risks identified | pass | Spec mocks, the chip blinking on `addAppliance`, a stale in-flight refetch (corrected by the write's own snapshot), shared `today.live.*` keys, rules deploy |

Verified in the code: `watchHousehold`, `useLivePlan` and its sources, the stores' `load()`/`reset()` and their absent counter, `RoomView.vue` 206 lines and `TodayView.vue` 222, only `TodayView.vue` imports `@/livePlan.js`, the spec files of T1–T9 exist, `ChoresView.spec.js` sets `uid: "u1"`, the e2e smoke opens `/rooms`, and `toRoom` returns `name`, `type`, `appliances` and `choreCount` (the fields stored on a room document).

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| – | | none | |

## Suggestions

- On All chores, `useLiveLists` also refreshes the rooms store when it is still loaded from an earlier visit to Rooms, so each change costs one extra `GET /rooms`. It does no harm. If it is cheap, the wrapper could refresh only the stores the page loads, for example `useLiveLists(loaded, { rooms: false })`. Otherwise, leave it and note it in `dev-log.md`.
- Step 7's spec table says "none if the run stays clean" for `App`, `householdExit`, `sessionExit` and `guard`. Run `test` once and check for Vue warnings as well as failures: a `watchHousehold` error inside a watcher can show only as a warning.
- In `useLiveHousehold`, decide between the two modes by whether the `day` option was passed (`day !== undefined`), not by whether the day value is null. Otherwise, Today with no day yet would start a rooms listener.

## Decision

Approved: development can start.
