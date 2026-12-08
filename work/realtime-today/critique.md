---
task: realtime-today
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: realtime-today, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R3 by T1–T4; R4 by T5 and the build check; R5–R7 by T6–T8; R8–R9 by T7, T9, T10 |
| One logical increment; existing behavior keeps working | pass | `firestore-rules.test.js` stays valid (`test-firestore-rules/*` still denied); `emulatorUrl` unchanged |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~130–150 lines in 9 production files (locales count as 2); dev deps only (`@firebase/rules-unit-testing` 6.0.0, peer `firebase ^13.0.0`, verified with `npm view`) |
| Testable: essential tests mapped to requirements, commands given | pass | T8's `since` `2026-12-06T10:00:00Z` matches the spec's fixture day `2026-12-07` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 192 lines; snippets only for the rules and the listener |
| Follows `docs/standards/` (rule IDs) | pass | SEC-11/SEC-12 (read-only, no browser write), JS-8 (`firestoreEmulator` pure), TEST-4 (unique household IDs, no `clearFirestore`), TEST-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | supersedes D6, D24, D47 (anticipated by D24's alternative); D80–D82 and D102 kept |
| No over-engineering | pass | listener module and composable keep `TodayView.vue` (216 lines, VUE-1 ~200) from growing |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | fail | rules are correct (no recursive match, `get()` failure denies, no `resource` reads so list queries pass); the composable's watch key re-fires on every plan refresh (C1) |
| Risks identified | pass | |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 4 | The watch source is a getter that returns a new array `[plan.state === "loaded", household.currentId, plan.plan?.day, auth.user?.uid]`. Vue compares a getter's result with `Object.is`, so every assignment to `plan.plan` (each `refresh()` after `onChange`, `drop()` after Done) re-runs the getter, yields a new array and fires the callback: both listeners are torn down and re-subscribed after every change, the chip flips to `off` (hidden) and back, each restart costs two more `get()` reads, and a change that lands between the refetch and the new first snapshot is swallowed by the skipped first snapshot (R6). | Watch the parts element-wise: an array of getter sources (`watch([() => plan.state === "loaded", () => household.currentId, () => plan.plan?.day, () => auth.user?.uid], …, { immediate: true })`) or a primitive string key. Add one assertion to T8: after `onChange` and the refetched plan (same `day`), `watchHousehold` is still called only once. |

## Suggestions

- Context says `TodayView.vue` is about 250 lines; it is 216. No effect on the design.
- task-doc-updates should mark D6, D24 and D47 as superseded and update the `firestore.rules` and `firebase.js` rows of `docs/ARCHITECTURE.md`.

## Decision

changes-requested: run task-planning again for C1.
