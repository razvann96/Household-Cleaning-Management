---
task: web-theme
artifact: review
round: 1
plan_version: 1
reviewed_commit: ec59b40    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: web-theme, round 1

## Reviewed

- `git diff main...ec59b40`: 17 files, +658 / -42 lines (production: 10 files, +151 / -42; no new dependency)
- build: passes, `dist/manifest.webmanifest` has `theme_color` `#2A6762`, `background_color` `#F8FAF9`; test: API 234 passed, web 276 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `d8cc22a` | 1. Palette module | conforms: all 18 hex values match the plan's table; plain data, no imports |
| 2 | `842068b` | 2. Vuetify plugin (+ T1, T2) | conforms: factory kept (TEST-4); T1 reads Vuetify's computed `on-*`; T2 restores only `matchMedia` and resets modules (critique suggestion 1); T1/T2 moved into this step, justified |
| 3 | `1c8c3b2` | 3. Manifest | conforms (R9 verified on the build output) |
| 4 | `8040c82` | 4. Icons | conforms: named `@mdi/js` imports (D171), `room` reuses `mdiHomeOutline` |
| 5 | `d1631f9` | 5. Card rows | conforms; `border` added (critique suggestion 2, the plan's own fallback), justified; every `data-testid` kept, cards not interactive |
| 6 | `2fd71ab` | 6. Meta items and room chip (+ T3) | conforms: no new i18n key (VUE-5); `RouterLink` is the 44 px target (VUE-6), chip has no `to`/click, so no nested control; `meta` filter drops repeat when `recurrence` is null and importance outside the overview |
| 7 | `a89a5cd` | 7. Navigation | conforms: `bg-color`/`color` `surface-light`, `active-color="primary"`, list `color="primary"`; bold `aria-current` rule kept (D172) |
| 8 | `ce19ec4` | 8. Language switcher, 9. checks | conforms: theme variables instead of hex; `git grep` for hex in `.vue` prints nothing (R8) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | | | | | |

## Previous findings

— (round 1)

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; `theme-switcher` is a follow-up feature)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing (both colour schemes at 360 px and 1280 px, card separation, active navigation item, room chip, language switcher in dark mode).
