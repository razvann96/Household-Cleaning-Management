---
task: history-infinite-scroll
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: history-infinite-scroll, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 and R12 map to steps and T1–T10; R10 and R11 move to `history-filters-ui` by the user's choice (2026-12-08), recorded in Summary and as TD-history-infinite-scroll-1 |
| One logical increment; existing behavior keeps working | pass | read-only API additions; `TodayView.spec.js:117` asserts on `pages.comingSoon`, and the plan drops that assertion together with the key |
| Within the increment budget (files, lines, dependencies) | pass (tight) | own estimate: validation ~60, store ~30, routes ~30, web store ~65, view ~90, row ~40, router ~5, placeholder −17: ~320–340 changed code lines, 9 code files (JSON not counted, as in earlier critiques); no dependency. The plan names what to drop first if it runs over |
| Testable: essential tests mapped to requirements, commands given | pass | one or two tests per requirement; T4 is one table; jsdom lacks `IntersectionObserver`, handled by emitting `load` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 210 lines, about the limit; snippets only for the cursor, the query and `onLoad` |
| Follows `docs/standards/` (rule IDs) | pass | SEC-5 (`requireMember`), SEC-9 (cursor, filter IDs, before the completions read), API-4/API-5 (`fields`, all errors collected), API-9 (`toCompletionRecord`), DATA-1/DATA-2, VUE-2/3/5 |
| Consistent with `docs/ARCHITECTURE.md` | pass | completion copies (D61), ID shape (D73), household zone for days (D29), Vuetify only (D31) |
| No over-engineering | pass | one filter at a time, no combinations; `limit + 1` instead of a count |
| Placeholders recorded, with what removes them | pass | TD-history-infinite-scroll-1 → `history-filters-ui`; closes TD-web-layout-shell-1 and TD-completions-api-F1 |
| Snippets correct and secure | pass | verified: `toCompletionRecord` and `listCompletionsBetween` in `db/households.js`; `completionId` param handler (`routes/households.js:122`) already enforces `<choreId>--<day>`; `isDay` exported from `validation/chores.js`; `formatDay` in `planActions.js`; `todayIn` in `days.js`; `firebase.json` has no `indexes` yet. `VInfiniteScroll` (4.3.6 source): `load({ side, done })`, no request while `empty` or `loading`, error slot `props.onClick` calls `intersecting(side)`. Ordering `doneAt desc, __name__ desc` is served by the single-field index unfiltered and by `(<copy> ASC, doneAt DESC)` with implicit `__name__ DESC` when filtered. Cursor: canonical base64url and `toISOString` round trip reject tampering; stored `doneAt` values are ms-precision JS Dates, so the ISO cursor loses nothing |
| Risks identified | pass | indexes not enforced by the emulator, `startAfter` with a document ID, noon `doneAt` for earlier days, jsdom intersection |

## Required changes

None.

## Suggestions

- Step 7: a `// TODO(...)` line inside `<template>` renders as page text. Put the marker in `<script setup>` as a `//` comment, or in the template as `<!-- TODO(TD-history-infinite-scroll-1): … -->`.
- Error-slot Retry: in `intersect` mode `intersecting()` returns early when the end sentinel is not intersecting (`VInfiniteScroll.js:139`). The button sits just below the sentinel, so it normally works; the manual test should tap Retry after a failed page 2 once.
- `loadMore` racing a new `load()` (leave History and return while page 2 is in flight) would append the old page to the new list and give duplicate row keys. A request counter in the store, as the plan store's `latest`, or ignoring the answer when `state` is no longer `loaded`, avoids it in two lines.
- `decodeCursor`: the `text.length > 400` guard is redundant with the canonical check, but it bounds the decode work cheaply; keep it if the lines allow.

## Decision

approved: development can start.
