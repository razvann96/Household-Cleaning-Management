---
task: members-manage-api
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: members-manage-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 map to steps 1–5 and T1–T8 |
| One logical increment; existing behavior keeps working | pass | `updateHousehold` has one caller (`routes/households.js:209`), none in `api/test`; the `{}` → 400 test asserts only status and `error` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~110–140 lines in 4 production files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T4 with `constructor` covers the prototype trap |
| Concise: under about 200 lines, snippets only for critical parts | pass | 164 lines; one store snippet, one route snippet |
| Follows `docs/standards/` (rule IDs) | fail | DATA-5: the transfer's owner check runs outside the transaction (C1) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order kept (no `router.param` for `memberId`); D196 makes deleting `currentHouseholdId` enough |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | reads before writes; `memberIds.includes` before any use of the uid as a path or document ID; FieldPaths for uids |
| Risks identified | fail | the TOCTOU risk is described as harmless, but a former owner can still transfer (C1); step 1's rewrap target no longer exists (C2) |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 3, Step 5, Risks | "Only the owner transfers ownership" is checked by `requireRole` on `res.locals`, before the transaction, while step 3 demotes the snapshot's `ownerId` whoever the caller is. Owner A sending a leave (or a transfer to B) and a transfer to C at the same moment: the second transaction runs after A is no longer owner and still moves ownership from B to C. `removeMember` checks `ownerId !== by` on the snapshot; the transfer must too (DATA-5). | Pass the caller to `updateHousehold` (`updateHousehold(householdId, changes, by)` or `{ by }`); for a transfer, return `{ forbidden: true }` with nothing written when `data.ownerId !== by`, checked before the membership check; the PATCH route maps it to 403 `Only the household owner can do this`. Rewrite the matching Risks bullet. No new test needed beyond T7/T8. |
| C2 | Context, Files #1, Step 1 | TD-digest-quiet-hours-F1's 119-character comment is gone: household-switcher rewrapped it (`users.js:106-109`), and no line in `users.js` is over 106 characters. The step would edit an arbitrary line. | Drop the rewrap from Files #1 and Step 1; say in the plan that `dev-log.md` notes it as already fixed, so task-doc-updates closes TD-digest-quiet-hours-F1. |

## Suggestions

- R7 says "the next member in `memberIds`"; the plan takes the first remaining member, which can differ after a transfer (R9). The R7 criterion still holds; name this choice in `dev-log.md` so task-doc-updates records it as a decision.
- `memberId` is never allow-listed (SEC-9). The plan is safe because `memberIds.includes(uid)` runs before the uid becomes a path or document ID; a one-line comment on the route saying so would stop a later edit from moving the profile read earlier.

## Decision

changes-requested: run task-planning again for C1 and C2.
