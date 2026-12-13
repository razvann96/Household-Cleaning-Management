---
task: history-filters-ui
artifact: pr
branch: history-filters-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/64
---

# feat(history): filter the history by room, person or chore

## Summary

A member can narrow the History page to one room, one person or one chore (one filter at a time, D116). The filter lives in the URL (`?roomId=`, `?uid=`, `?choreId=`, written with `router.replace`), survives a reload and every infinite-scroll page, and a chore's history opens from its ⋮ menu on the Room page. Web only, no API change; closes TD-history-infinite-scroll-1.

## Changes

- History store keeps one filter and sends it, encoded, with the first page and every later page; unfiltered paths are unchanged (`web/src/stores/history.js`).
- History page reads the filter from `route.query`, loads once per filter, writes changes with `router.replace`, shows a filtered-empty message and keeps the filter bar outside the loading/error/empty states, so a bad URL can be cleared (`web/src/views/HistoryView.vue`).
- New `HistoryFilters` component: clearable room and person selects (an unknown value shows "No longer available"), a closable chore chip named from the chores store or the listed completion's copy; 44 px targets for the chip and the clear icons (`web/src/components/HistoryFilters.vue`).
- Room page: a History item in the chore row's ⋮ menu pushes `/history?choreId=<id>` (`web/src/components/ChoreRow.vue`, `web/src/components/RoomChores.vue`, `web/src/icons.js`).
- Romanian and English texts under `history.filter.*` (`web/src/i18n/locales/history/`).
- Tests: store filter paths, view filter flows (pick, switch, clear, infinite scroll, chip, filtered empty, translated chip label) with a memory router, Room menu → History.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (with the emulators, seeded):

- History, pick a room: URL `?roomId=<id>`, scroll to the end, every page request carries the filter; reload keeps the select.
- Pick a person: the room select clears, the URL has only `uid`; clear it for the whole feed; Back leaves History.
- Room page, chore ⋮ → History: `?choreId=<id>`, chip "Chore: <title>", only that chore; close the chip for the whole feed; Back returns to the room.
- A filter with no completions shows "Nothing recorded for this filter."; the chip's close button is labelled in both languages, with no console warnings.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 3 | approved |
| Tests | `test-report.md`, round 2 | pass |

## Tech debt

- None added; TD-history-infinite-scroll-1 is resolved (its TODO is removed).

## Follow-ups

- history-combined-filters: room and person together (API, indexes), only if wanted.
- chores-history-link: a History link on the All chores page.
