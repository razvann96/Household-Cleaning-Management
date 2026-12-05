---
task: households-write-api
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: households-write-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 map to Steps 1–7 and T1–T8 |
| One logical increment; existing behavior keeps working | pass | Read routes unchanged; the Step 0 hash plus `seed-generate` guard the seed refactor. Faker call order checked: one `arrayElement` per chore in room order, then `withFixedRules`, the same as today; `assignee: null` keeps the key position, so the JSON hash can match |
| Within the increment budget (files, lines, dependencies) | pass, at the limit | Own estimate: about 300 new lines (`build.js` ~85, validation ~60, db ~80, routes ~50, `dates.js` ~15, `roles.js` ~12) plus the 45-line move, counted once; 9 code files; the two JSON copies are data, like the lock files. No new dependency. If development goes over, cut Step 2 first: the scope's Impact list does not include it, and its debt targets `daily-plan-api` |
| Testable: essential tests mapped to requirements, commands given | pass, with C1 | T4's `min(k, everyDays)` check also passes on the clustering described in C1 |
| Concise: under about 200 lines, snippets only for critical parts | pass | 204 lines |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1 (users helpers), DATA-5 (one transaction, reads first), DATA-6, API-3/4/5, SEC-5, SEC-9 (allow-list zone pattern) |
| Consistent with `docs/ARCHITECTURE.md` | pass | Data model fields match; D26/D40 extensions and the "build from `catalog.json`" choice are listed for task-doc-updates |
| No over-engineering | pass | `build` callback into the store is justified by the profile-dependent locale |
| Placeholders recorded, with what removes them | pass | None needed; debt moves are stated |
| Snippets correct and secure | fail | C1 (stagger rule); see also the `.toDate()` suggestion |
| Risks identified | pass | |

House template, counted from `catalog.json`: 85 chores, all elastic; by `everyDays`: 1→1, 3→7, 7→23, 14→6, 30→25, 60→6, 90→12, 180→5.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 4 (`firstDueAt`), T4 | `slot % everyDays` puts a group of k chores on days 0…k−1. It spreads a group across its interval only when k ≥ `everyDays`. In the house template all 12 chores that repeat every 90 days fall due on days 0–11, all 5 every 180 days on days 0–4, and all 6 every 60 days on days 0–5. These rare jobs arrive in one wave in the first two weeks, which defeats the staggering the scope chose ("no pile on day one", calm onboarding). The snippet's comment ("spread over its first cycle") claims more than the code does. | Spread each group over its whole first interval. For example, the offset `Math.floor(slot * everyDays / k)`, where k is the group size (two passes, or count the groups first), gives distinct days when k ≤ `everyDays` and wraps evenly otherwise. Keep it deterministic. Extend T4 with one assertion that a long-interval group is spread: for example, the 90-day group's last offset is at least `everyDays / 2`. |

## Suggestions

- Step 6, re-anchor: the chore dates read in the transaction are Firestore Timestamps, so call `.toDate()` before `dayKey`. `Intl.DateTimeFormat.format` throws on a Timestamp.
- T6 writing 10 households directly with `getDb` follows the fixture pattern in `households.test.js`; fine as planned.
- `build.js` must not import `@faker-js/faker`, even indirectly. A one-line comment at its top saying why prevents a later regression.

## Decision

changes-requested: run task-planning again for C1.
