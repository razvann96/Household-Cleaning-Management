---
task: room-freshness-tiles
artifact: review
round: 1
plan_version: 1
reviewed_commit: 5d9118b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: room-freshness-tiles, round 1

## Reviewed

- `git diff main...5d9118b`: 10 code and test files, +336 / -26 lines (production: 6 files, +191 / -26; most of `RoomsView.vue` is re-indentation, `git diff -w` checked)
- build: succeeds; test: 491 passed, 0 failed (62 files, web; API unchanged, not run); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `58f9ad2` | 1. Helper `web/src/freshness.js` | conforms: matches the plan's snippet; `Object.hasOwn` keeps unknown / prototype keys unscored; level from the rounded %; T1–T4 cover R1–R4 |
| 2 | `89e50bf` | 2. Tint classes, 3. Messages, 4. `HomeFreshness.vue`, 5. `RoomsView.vue` | conforms; `freshClass` helper is a justified readability choice; `need-*` edge kept; same `chores.state === "loaded"` guard as `needs` (R7); T5–T9 present |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | No findings | — | — |

Checked without findings:

- Correctness: home score over `chores.chores` (weighted, not a mean of rooms), T6 pins 67 % vs 50 %; attention count ignores unscored rooms (`room?.level`); home sheet hidden when nothing is scheduled (plan decision).
- Contrast: T9 uses `surface` (the card colour) and high emphasis, matching `--v-card-subtitle-opacity: 1` on tinted cards; the need line has no colour class, so it stays `on-surface` on the tint.
- i18n (VUE-5): keys identical in RO / EN; Romanian 4-form plural with "de" tested at 1 and 20; English zero form.
- Structure: `HomeFreshness.vue` is a non-link `v-sheet` with `section` + `h2` (VUE-1); helper is pure with no imports (JS-8); no leftovers, no new dependency, size within budget.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing, which also runs the plan's manual CSS check (TEST-8: tints in all palettes and modes, subtitle opacity, hover overlay).
