---
task: digest-quiet-hours
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: digest-quiet-hours, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R5 → T1, R5a → T2, R7 → T3 + T5, R7a → T4 (existing `isDigestDue` test, no `quietHours`) |
| One logical increment; existing behavior keeps working | pass | `quietHours` optional everywhere; `undefined` → `inQuietHours` false, so the due check is unchanged without it |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 4 production files, about 45–55 changed lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T5 at `NOW` = 09:00 Bucharest with quiet 08:00–10:00 and the seeded `digestTime` 08:00 is genuinely held back |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; snippets only for validation, clearable fields and the due check |
| Follows `docs/standards/` (rule IDs) | pass | SEC-9 (type check before pattern, rebuilt object), API-5, API-9 (`pickQuietHours`), DATA-6, TEST-4/TEST-7 for the F1 move |
| Consistent with `docs/ARCHITECTURE.md` | pass | follows the `away` pattern in `users.js`; ARCHITECTURE rows for `users.js` and `digest.js` to be updated by task-doc-updates |
| No over-engineering | pass | `CLEARABLE` list is a small generalisation of an existing special case, justified by a second clearable field |
| Placeholders recorded, with what removes them | pass | none new; TD-daily-digest-1 and TD-daily-digest-F1 resolved; the midnight-window limitation is flagged for KNOWN_ISSUES |
| Snippets correct and secure | pass | `checkDigestTime` rejects non-strings and `undefined`; `null`/arrays/strings rejected before destructuring; window logic checked: 22:00–09:00 holds 08:00 and 08:59, releases 09:00; 12:00–14:00 does not hold 08:00 |
| Risks identified | pass | the F1 move relies on one Firebase app per process (`firestore.js` caches the first project ID) and node:test running each file in its own process; both hold |

## Required changes

None.

## Suggestions

- T2: one case with a non-string time (for example `{ from: 2200, to: "07:00" }`) would show the SEC-9 type check directly; optional, as `checkDigestTime` already has it.
- `digest-run-empty.test.js`: keep the "Multiple projectIds" comment from `digest-run.test.js`, as the plan's risk says, so the warning does not puzzle a reader.

## Decision

Approved: development can start.
