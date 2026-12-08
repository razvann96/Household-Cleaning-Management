---
task: household-invites
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: household-invites, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R13 map to steps and to T1–T12; SEC-10 to T13 |
| One logical increment; existing behavior keeps working | pass | new routes and a new collection; existing routers gain an option with a default; no existing test changes |
| Within the increment budget (files, lines, dependencies) | pass | own estimate unchanged: about 250–290 lines in 6 production files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T13 now also covers the mixed-case URL |
| Concise: under about 200 lines, snippets only for critical parts | pass | 195 lines |
| Follows `docs/standards/` (rule IDs) | pass | SEC-10: the redaction is case-insensitive, matching Express's default routing (C1 resolved) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44, D54, D58, D122; the index note now cites the `firestore.indexes.json` row (`ARCHITECTURE.md:46`), which says the emulator does not enforce indexes |
| No over-engineering | pass | `previewInvite` is now two plain reads |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `/^(\/api\/invites\/)[^/?#]+/i` with `$1:token` maps `/API/Invites/abc/accept` to `/API/Invites/:token/accept` and leaves `/api/households/x` alone; expiry compared with `toMillis()` / `getTime()` |
| Risks identified | pass | membership shape, index shapes, log format |

Verified against the code: `CONFLICTS` in `routes/households.js:40` is private and holds the `profile` message the plan exports and reuses; the rest as in round 1.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1: C1 resolved (Step 1 regex with `i` and `$1`, T13 extended). All four suggestions were taken.

## Suggestions

- Exporting `CONFLICTS` exposes its `limit` key too; if that feels loose, export only the profile message as its own constant (`PROFILE_CONFLICT`). Either works.

## Decision

approved: development can start.
