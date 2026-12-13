---
task: chores-list-filters
artifact: pr
branch: chores-list-filters
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/68
---

# feat(chores-list-filters): filters on the all chores page

## Summary

On the All chores page (`/chores`), a member can narrow the sorted list by room, by assignee (a member or the shared pool) and by due state (Overdue, Today, Upcoming, Not scheduled; several at once), in any combination. The filters live in the URL beside `sort`, so they survive a reload and add no history entry. Filtering runs in the browser on the already loaded chores: no API change.

## Changes

- `web/src/choreFilters.js` (new): pure `parseFilters`, `withFilters`, `filterChores` (AND across filters, OR among due states) and `roomOptions` (rooms by name, UI-locale order); invalid due tokens dropped, repeated keys count by their first value.
- `web/src/components/ChoreFilters.vue` (new): clearable room and assignee selects ("Shared pool" first, the caller marked "(you)", stale values shown as "No longer available") and due-state filter chips with `role="button"` and `aria-pressed`, 44 px targets.
- `web/src/views/ChoresView.vue`: filters read from the query, list = sort of filter, changes written with `router.replace`; a filtered-empty state "No chores match the filters" with Clear filters, which keeps `sort`.
- `web/src/i18n/locales/pages/en.json`, `ro.json`: `pages.chores.filter.*` texts.
- Tests: `web/src/__tests__/choreFilters.spec.js` (new), `web/src/views/__tests__/ChoresView.spec.js` (four page tests).

Production code: 247 added and 5 removed lines in 5 files; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (done in the test report, with the emulators and the seeded `demo-apartment-1` household): pick a room, an assignee and due chips on `/chores` and check the list and the URL; reload keeps the filters; Back after several filter changes leaves the page; `?sort=room&due=bogus&room=gone` shows "No longer available" and the empty state, and Clear filters keeps `?sort=room`; at 360 px in RO and EN the chips and clear icons are at least 44 px high, with no horizontal scroll; Space and Enter toggle a focused chip.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- room-chores-sort: sort (and possibly these filters, without the room select) on the Room page
