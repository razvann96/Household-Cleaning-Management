---
task: history-filters-ui
artifact: review
round: 2
plan_version: 2
reviewed_commit: be99c5c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: history-filters-ui, round 2

## Reviewed

- `git diff main...be99c5c`: 11 code and test files (8 production), +441 / -45 lines (`api/` and `web/`); production 238 added, 16 removed (dev log)
- build: built; test: API 257 passed, web 433 passed, 0 failed; lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `fa7eece` | 1. Store: one filter for every page | conforms (round 1) |
| 2 | `85a8958` | 5. Texts (+ icon of step 4) | conforms (round 1) |
| 3 | `ca52fde` | 2. HistoryView, 3. HistoryFilters | conforms after F1–F4 (round 1) |
| 4 | `482bdff` | 4. Chore row menu and Room page | conforms (round 1) |
| 5 | `22315fd` | F1 | fixed; `.v-chip.v-chip--density-default` takes `height: calc(var(--v-chip-height) + 0px)`, Vuetify's chip CSS is in `@layer vuetify-components`, so the unlayered scoped `--v-chip-height: 44px` wins; the 44 × 44 close button fits the 44 px chip |
| 6 | `1399d63` | F2 | superseded in part by increment 9; `content-box` + 10 px padding on the icon (the click target) gives 44 × 44 |
| 7 | `d08f389` | F3 | fixed; asserts query `{}`, empty select, requests `[FIRST?roomId=k, FIRST]`; T5's title corrected to R7 |
| 8 | `87a02d1` | F4 | fixed |
| 9 | `8fd6fcb` | F2, continued | fixed; `.v-field__clearable` has `overflow: hidden` (checked in `VField.css`), so dropping the negative margin keeps the 44 px box unclipped; `center-affix` centres it in the 48 px field. Layout not checked in a browser: task-testing checks it (dev log, Notes for testing) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | — | — | No new findings | — | — |

## Previous findings

| ID | Status |
| --- | --- |
| F1 | fixed (`22315fd`) |
| F2 | fixed (`1399d63`, `8fd6fcb`); `ChoreMoreOptions.vue:156` keeps the same pattern, outside this task's scope |
| F3 | fixed (`d08f389`) |
| F4 | fixed (`87a02d1`) |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none added; `TODO(TD-history-infinite-scroll-1)` removed)
- Accepted as debt in this review: none

## Decision

approved: continue with task-testing. Check the 44 px targets of the chip's close button and the selects' clear icons at 360 px in a browser.
