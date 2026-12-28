---
task: chores-history-link
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: chores-history-link

## Increment 1: plan steps 1 and 2 (link and tests)

- Commit: `c4dde6c` feat(chores-history-link): add a History link to each All chores row
- Changes: `web/src/components/ChoreRow.vue`: overview-only `RouterLink` to `/history?choreId=<id>` (icon + `nav.history`), `.room-link` renamed `.detail-link` and shared; `ChoresView.spec.js`: `mountView` takes a locale, two new tests; `ChoreRow.spec.js`: one new test
- Decisions: the click test spies on `router.push` and waits with the file's `settle` helper, because the History route is lazy-loaded (critique suggestion)
- Tests: T1+T2 (links on every row, text, href, click sets route `history` with `choreId`), T3 (RO text "Istoric"), T4 (no link outside overview); T5 is the existing hold-menu test
- Review focus: `.detail-link` keeps the 44 px height for both links (VUE-6); the link does not depend on `chore.room`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 535 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | ok |

## Notes for testing

- Open `/chores`: each row shows a History link after the room chip; it must be at least 44 px high at 360 px width and open History filtered to that chore.
