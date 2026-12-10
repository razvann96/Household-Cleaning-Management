---
task: invites-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: invites-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R14 mapped to steps and T1–T15, unchanged from v1; R12 now explicit that "Open Today" sends no request |
| One logical increment; existing behavior keeps working | pass | guard keeps onboarding exempt via `meta.withoutHousehold`; Settings specs send no request (no current household) |
| Within the increment budget (files, lines, dependencies) | pass | ≈ 320 lines in 7 production files (+2 locale files), no dependency; upper edge, split trigger at ~165 lines recorded in risks |
| Testable: essential tests mapped to requirements, commands given | pass | T6 adds the "existing ID stays in place" case; T12 checks no POST; commands match `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets for guard, `join`, message map |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1…6, TEST-5/6/7 as in round 1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | `join` appends only when absent, matching `FieldValue.arrayUnion` (`api/src/db/users.js:56`) and D83/D129 |
| No over-engineering | pass | per-feature `retry` keys match `history`, `onboarding`, `today` locales |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `join` snippet checked against `household.js` (`householdIds` ref, `post` imported); accept route at `api/src/routes/invites.js:42` |
| Risks identified | pass | adds the member-sees-current-household case (deferred to `household-switcher`) |

## Required changes

None. C1 (round 1) is resolved: step 2 never reorders, step 5's "Open Today" only navigates, T6/T12 cover both.

## Suggestions

- In T6, assert that `join` for a new ID leaves the earlier IDs in their order (one extra expectation in the same test, no new test).

## Decision

approved: development can start.
