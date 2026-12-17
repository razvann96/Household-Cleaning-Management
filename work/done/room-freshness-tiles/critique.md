---
task: room-freshness-tiles
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: room-freshness-tiles, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 T1; R2 T2; R3 T1, T3, T5; R4 T4; R5 T5; R6 T6; R7 T7; R8 T8, T9 and the manual run |
| One logical increment; existing behavior keeps working | pass | `needs`, the need line and edge are unchanged; the existing specs select `a` and `.v-card` (the home sheet is a non-link `v-sheet`) and use `toContain` on card text; e2e counts `a[href^="/rooms/"]` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 140–160 production lines in 6 files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 9 tests, one per requirement path plus R7's failure; web-only commands, since the API does not change |
| Concise: under about 200 lines, snippets only for critical parts | pass | 202 lines; snippets only for the helper, the tint CSS, the computed and the contrast test |
| Follows `docs/standards/` (rule IDs) | pass | JS-8 (pure helper), VUE-1, VUE-5 (all text in RO/EN, 4-form RO plural as `rooms.card.appliances`), TEST-8 (manual CSS check) |
| Consistent with `docs/ARCHITECTURE.md` | pass | status colours from the theme (D173, D191); `Object.hasOwn` guard as `applyTheme` (D190); browser-side score, no API change |
| No over-engineering | pass | no options, thresholds or API layer; one small component |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | verified: list chores carry `due` (`withDue`, `api/src/routes/households.js:533`) and `importance`; Vuetify 4.3.6 `.v-card-subtitle` reads `--v-card-subtitle-opacity`, `.v-card-text` is at opacity 1, the elevated card sets `background` in `@layer vuetify-components`, so unlayered `.fresh-tint` wins; `high-emphasis-opacity` is in the computed theme variables; `color-mix` at 12 % equals `over(…, 0.12)` in sRGB; rounding before `levelOf` avoids "80 % · Okay"; no user input reaches HTML |
| Risks identified | pass | hover overlay, the pre-existing untinted subtitle contrast (to `dev-log.md`), visual density |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | — | — |

## Suggestions

- The score text is built twice (`scoreText` in `RoomsView.vue` and in `HomeFreshness.vue`); the view could pass the finished string as a prop, so the component only shows it.
- A room with no chores at all shows both "no chores" and "No scheduled chores"; R3 allows it, but the freshness line could be left out when the room has no chores, if it reads as redundant in the manual run.
- At 202 lines the plan is at its limit; a revision should not grow it.

## Decision

Approved: development can start.
