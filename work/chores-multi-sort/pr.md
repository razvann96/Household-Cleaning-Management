---
task: chores-multi-sort
artifact: pr
branch: chores-multi-sort
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/35
---

# feat(chores): all chores page with multi-criteria sort

## Summary

A new All chores page (`/chores`, signed-in only) lists every chore of the household and orders it by several criteria at once (due date, importance, room, duration), each ascending or descending, in a priority the member chooses. The sort lives in the URL query (`?sort=due,-importance`), so it survives reload and back; missing or invalid queries fall back to due date ascending.

## Changes

- `web/src/choreSort.js`: pure `sortChores(chores, criteria)` (missing values last in both directions, title tie-break, locale-aware room names), `parseSort` / `formatSort` for the URL format
- `web/src/components/ChoreSortBuilder.vue`: criteria builder (add a key at most once, flip direction, remove; order is priority), 44 px targets, no mutation of the model
- `web/src/components/ChoreRow.vue`: opt-in `overview` prop that hides the ⋮ menu and shows importance and a link to the room; the Room page is unchanged
- `web/src/views/ChoresView.vue`: the page, with the sort read from and written to the URL (`router.replace`), and loading, error (with reason and Retry), empty and loaded states
- `web/src/router/index.js`, `web/src/components/AppNavigation.vue`: lazy `/chores` route and a fifth navigation item ("Treburi" / "Chores"), with a CSS rule so five bottom-navigation items fit at 360 px
- `web/src/i18n/locales/{pages,nav}/{ro,en}.json`: page and navigation texts
- Tests: `choreSort.spec.js` (new), `ChoresView.spec.js` (new), `App.spec.js` (five navigation links, `/chores` active link and title)

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (with the emulators and the seeded data):

- Open Treburi / Chores in the navigation: every chore once, with due badge, minutes, importance and a room link, no ⋮ menu.
- Open `/chores?sort=room,-minutes`: the builder shows Room ↑, Duration ↓ and the list follows it (Romanian collation for room names).
- Add Importance and flip it: the URL becomes `sort=due,-importance` without a new history entry; reload keeps the sort.
- Try `/chores?sort=foo,-due,due` (Due date ↓) and `/chores?sort=` (Due date ↑).
- At 360 px the five bottom-navigation items fit on one row and the builder wraps; at 1280 px the sidebar shows five items.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None new. Accepted review findings for a later task: the room link's touch target is under 44 px (F1); the sort toggle's `aria-label` does not start with its visible text (F3); 321 production lines against the budget's "about 300" (F2, no change). TD-today-room-checkoff-F2 stays open.

## Follow-ups

- chores-list-filters: room, assignee and due-state filters on the All chores page.
- room-chores-sort: the same sort builder on the Room page, without the room criterion.
