---
task: history-infinite-scroll
artifact: review
round: 1
plan_version: 1
reviewed_commit: 94b2508    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: history-infinite-scroll, round 1

## Reviewed

- `git diff main...94b2508`: 23 files, +1461 / -27 lines (production code: 8 code files, +369 / -23, plus JSON)
- build: built (the existing chunk size warning only); test: 377 passed (API 155, web 222), 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `ead169e` | 1. Query parser and cursor | conforms; `decodeCursor` checks alphabet, length, ISO round trip, completion ID shape (D73) and canonical re-encoding (SEC-9); all errors collected (API-5) |
| 2 | `78c8bcc` | 2. Storage | conforms; `FILTER_FIELDS` private to the store (DATA-1); `limit + 1` read gives `hasMore`; records via `toCompletionRecord` (API-9) |
| 3 | `dcbfed5` | 3. Routes | conforms; 400 before `listCompletions` (T4 counts calls); `next` only when `hasMore`, from the last record's ISO `doneAt`; single GET relies on the existing `choreId`/`completionId` param handlers (404 before any read) |
| 4 | `a0715d4` | 4. Indexes | conforms; three `COLLECTION` indexes with `doneAt` DESCENDING; implicit `__name__ desc` covers the second `orderBy` |
| 5 | `91877c8` | 5. Web store | conforms; generation counter (critique suggestion) is justified and checked in both actions; failed `loadMore` changes nothing (R12) |
| 6 | `b96ea0a` | 6. Row (+ step 8 locales) | conforms; time formatted in the household zone (D29); null room and zero minutes skipped; locale move to this commit justified |
| 7 | `35101d1` | 7. Page | conforms; TODO marker present; test deviation (emit `intersect` on the sentinel instead of `load`) is justified and exercises Vuetify's real `done` and slots |
| 8 | `dafaa59` | 8. Router, placeholder, locales | conforms; no other user of `meta.titleKey` or `pages.comingSoon` remains (searched) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No findings | — | — |

Notes (no change required):

- Size: 393 changed production lines, over the ~300 budget; the user accepted it on 2026-12-08 (dev-log, increment 8), and the plan's fallback cuts would leave R8/R12 partly unmet.
- Cursor length: the longest chore ID (128) gives a cursor of about 220 characters, below `MAX_CURSOR_LENGTH` (400).
- The error slot's Retry runs only while the end sentinel is visible (Vuetify `props.onClick`); task-testing should tap it once, as the dev-log says.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TODO(TD-history-infinite-scroll-1)` in `HistoryView.vue`; TD-web-layout-shell-1 and TD-completions-api-F1 marked resolved, and the old TODO was deleted with `PlaceholderView.vue`)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing.
