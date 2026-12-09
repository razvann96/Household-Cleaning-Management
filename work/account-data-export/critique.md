---
task: account-data-export
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: account-data-export, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R5 → Steps 1–3, T1–T6; R4 proven by stub stores (T4), R5 by the membership check first in `householdEntry` |
| One logical increment; existing behavior keeps working | pass | one read-only route; `createMeRouter` only gains two injected stores, `app.js` already builds them |
| Within the increment budget (files, lines, dependencies) | pass | own estimate ~80–95 lines in 4 production files, no dependency, no index |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement plus the 401 security case; fixture spelled out with own IDs (TEST-4) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 189 lines; snippets are the store reads, the route head and the helper |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1 (reads in the stores), API-9 (explicit picks: `toProfile`, `toCompletionRecord`, `toInvite`, `{ id, name, timezone, role }`), JS-4, JS-7 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D28 (chores in memory), D116 (`by.uid` + `doneAt` index exists; implicit `__name__ desc` matches it), `FieldPath` for uid keys as in `addMemberInTransaction` |
| No over-engineering | pass | no new module, option or layer |
| Placeholders recorded, with what removes them | pass | none needed; follow-ups named |
| Snippets correct and secure | pass | verified: `getMemberHousehold` returns `members` (picked away), `toInvite` drops `tokenHash`, `toProfile` drops `createdAt`; chore docs hold no other member's reference (only `assignee`); `dayKey` already imported; file name carries no personal data; `Cache-Control: no-store` |
| Risks identified | pass | unbounded reads, TD-read-api-F1, index, nested field mask with fallback, corrupt `members` |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Interfaces: the chores are not exactly "as GET .../chores": that route adds `due` (`withDue`); the export returns the stored record without it. Fine for an export; say so in the dev log rather than in the API description.
- Invites created by the caller for a household that is skipped (left or deleted) are dropped by the grouping. That matches R2's per-household shape; note it in the dev log so `account-delete-api` knows these invites still exist.
- The nested field mask is new in this codebase (rooms avoided one, "the whole `appliance` map avoids a nested field mask"); if it misbehaves, take the planned fallback without further discussion.

## Decision

Approved: development can start.
