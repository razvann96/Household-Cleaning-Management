---
task: account-delete-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: account-delete-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1 + route check (T1); R2 `eraseFromHousehold` sole branch (T2); R3 reuses `removeMember` (T3); R4, R5 `anonymizeMember` (T3); R6 `deleteInvitesByCreator` first (T2, T3); R7 `deleteProfile`, `deleteAuthUser` (T2); R8 order + idempotent steps (T4, T5); R9 `by?.uid` guard (T6) |
| One logical increment; existing behavior keeps working | pass | `authTime` in `req.user` is dropped by `upsertProfile`'s destructuring and every other `req.user` reader destructures (`routes/households.js:156,175,239`, `routes/invites.js:43`); undo route already lets any member undo (`routes/households.js:804`); `plan.js:121` and `calendarView.js:91` are null-safe |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 150–180 production lines in 7 files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T6 map to R1–R9; T5 tests the stores directly because the emulator rejects the token once the Auth user is gone (`verifyIdToken` looks the user up), a sound reason |
| Concise: under about 200 lines, snippets only for critical parts | pass | 206 lines; snippets only for the paging, the route order and the retry logic |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1 (all persistence in stores), DATA-4 (`getAuthClient` from `firestore.js`), JS-7 exception for the sequential household loop justified (each `removeMember` writes the same profile), API-9 (no new fields exposed), TEST-8 (curl for README) |
| Consistent with `docs/ARCHITECTURE.md` | pass | one new decision (D207) left to task-doc-updates |
| No over-engineering | pass | no new layer or option; reuses `removeMember`, `recursiveDelete`, the existing `by.uid` and `createdBy.uid` indexes |
| Placeholders recorded, with what removes them | pass | TD-account-delete-api-1 (empty name in History) removed by `account-data-ui`; known issues listed |
| Snippets correct and secure | pass | paging: updated/deleted documents leave the `by.uid`/`createdBy.uid` query, so each `get` reads the next page; `FieldPath("minutes", uid)` with `doc.get(FieldPath)` and `batch.update(ref, fieldPath, value)` are valid Admin SDK calls; `NaN` age fails the check; prefix with trailing slash; household IDs come only from the caller's server-written profile, so the missing-household branch cannot delete someone else's data |
| Risks identified | pass | partial erase, Storage-before-Firestore order, concurrent leave (`conflict: "sole"`), emulator support, large histories |

## Required changes

None.

## Suggestions

- `eraseFromHousehold` counts `Object.keys(found.household.members)`, while `removeMember` checks `memberIds`; both stay in sync, and the `conflict: "sole"` fallback covers a mismatch, so this is only a consistency note.
- `anonymizeMember` and `deleteInvitesByCreator` may commit an empty batch (allowed by Firestore); skipping the commit when there is nothing to write saves a round trip.
- The plan is 206 lines; keep later revisions, if any, at or under 200.

## Decision

Approved: development can start.
