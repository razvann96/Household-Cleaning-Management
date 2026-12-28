---
task: chores-history-link
artifact: pr
branch: chores-history-link
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/83
---

# feat(chores-history-link): add a History link to each All chores row

## Summary

Each row of the All chores page now has a History link beside the room link. It opens `/history?choreId=<id>`, the same filtered history the Room page reaches from its ⋮ menu. The Room page is unchanged.

## Changes

- `web/src/components/ChoreRow.vue`: overview-only `RouterLink` (icon + "History"/"Istoric", 44 px target); `.room-link` renamed `.detail-link` and shared by both links.
- `web/src/views/__tests__/ChoresView.spec.js`: links on every row, text, href, navigation, RO label.
- `web/src/components/__tests__/ChoreRow.spec.js`: no link outside overview.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run lint
npm --prefix web run build
```

Manual: open `/chores` at 360 px width; each row shows a History link at least 44 px high that opens History filtered to that chore; a Room page shows no extra link.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None
