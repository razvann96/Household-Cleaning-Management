---
task: history-filters-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: bbace52    # HEAD when the review started
verdict: changes-requested   # approved | changes-requested
---

# Code review: history-filters-ui, round 1

## Reviewed

- `git diff main...bbace52`: 11 code and test files (8 production), +501 / -45 lines; production 226 added, 16 removed
- build: built; test: API 257 passed, web 432 passed, 0 failed; lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `fa7eece` | 1. Store: one filter for every page | conforms; unfiltered paths byte-identical, value encoded (SEC-9); `FILTER_KEYS` not exported, justified (JS-6) |
| 2 | `85a8958` | 5. Texts (+ icon of step 4) | conforms; key parity holds, Romanian wording fine; reordering justified |
| 3 | `ca52fde` | 2. HistoryView, 3. HistoryFilters | conforms except F1, F2, F3, F4; watch on the filter string with the `route.name` guard, `replace`, bar outside the state chain, `choreTitle` order as planned; merged steps and test-helper changes justified |
| 4 | `482bdff` | 4. Chore row menu and Room page | conforms; `push` (Back returns to the room), ChoreRow stays router-free |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | major | `web/src/components/HistoryFilters.vue:115-120` | The chip's close target is not 44 px high. `.v-chip` has `overflow: hidden` and a 32 px height (`--v-chip-height`, default size), so the 44 × 44 `min-*` on `.v-chip__close` is clipped to 44 × 32, and hit-testing is clipped with it. The comment claims a 44 px target. The close button is the only way to clear the chore filter (R7) | VUE-6 | Make the chip itself at least 44 px high (e.g. `height: 44px` on `.chore-chip`, or `size="x-large"`), so the close target is not clipped; keep the comment true |
| F2 | minor | `web/src/components/HistoryFilters.vue:77,88` | The selects' clear icons (`clearable`) are about 24 px, the only way to clear a room or person filter (R8). Same pattern as `ChoreMoreOptions.vue:156` | VUE-6 | Give `.v-field__clearable` a 44 px target, or record it in `tech-debt.md` with a TODO |
| F3 | minor | `web/src/views/__tests__/HistoryView.spec.js` | R8 (clearing a select empties the URL and loads the whole feed) has no test; T5 clears through the chip only | TEST-3 | Add one test: at `?roomId=k`, the room select emits `null` → query `{}`, request `FIRST` |
| F4 | nit | `web/src/views/HistoryView.vue:17` | The comment cites R2 for "the URL is the filter"; that is R4 | JS-5 | Cite R4 |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added; `TODO(TD-history-infinite-scroll-1)` removed)
- Accepted as debt in this review: none

## Decision

changes-requested: F1 goes back to task-development; fix F2–F4 in the same round (F2 may be recorded as debt instead).
