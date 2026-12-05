---
task: rooms-write-api
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: rooms-write-api, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | unchanged from round 1: R1–R8 → Steps 1–5, T1–T8 |
| One logical increment; existing behavior keeps working | pass | v2 changes only the 409 message source and the delete query projection |
| Within the increment budget (files, lines, dependencies) | pass | still ~235 lines in 5 production files; the two edits add no lines worth counting; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T8 unchanged; T4 checks the status and data, not the message text, so the template literal needs no new test |
| Concise: under about 200 lines, snippets only for critical parts | pass | 164 lines |
| Follows `docs/standards/` (rule IDs) | pass | DATA-5 / DATA-8 unchanged; KI-read-api-2 still honored (query, not `choreCount`) |
| Consistent with `docs/ARCHITECTURE.md` | pass | as in round 1 |
| No over-engineering | pass | no new abstraction; `MAX_ROOMS` imported next to `MAX_OWNED` (`routes/households.js:8`) |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `.select()` in a transaction query mirrors `createHousehold` (`db/households.js:53`); refs are enough for `tx.delete` and for the emptiness check (`size`); `MAX_ROOMS` exported from `db/households.js` as Step 3 says |
| Risks identified | pass | unchanged |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

Round 1 had no required changes; both round 1 suggestions are applied (Step 5 message from `MAX_ROOMS`, Step 4 delete query with `.select()`).

## Suggestions

- Step 5: keep the two new 409 messages out of the existing `CONFLICTS` map (its `limit` key already means the owned-households cap), or give them distinct keys, so the household and room limits are not confused.

## Decision

Approved: development can start.
