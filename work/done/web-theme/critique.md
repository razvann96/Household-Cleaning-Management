---
task: web-theme
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: web-theme, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R2 steps 1–2 + T1/T2; R3 step 7; R4–R5 step 5; R6–R7 step 6 + T3/T4; R8 step 8 + grep; R9 step 3 + build check |
| One logical increment; existing behavior keeps working | pass | `li` and every `data-testid` kept; existing specs check substrings ("10 min", "Importance: Low", chip link text "Kitchen", `href`), not the ` · ` separators |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 10 production files (at the limit, as the plan notes), ~130–160 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T3 new, T4–T5 existing; test, lint, build, e2e once, R9 grep on the manifest |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets limited to palette shape, `META_ICONS`, meta list, chip link |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, VUE-5 (no new keys), VUE-6 (44 px link), VUE-9, TEST-3, TEST-4, TEST-7; D171, D172 |
| Consistent with `docs/ARCHITECTURE.md` | pass | factory kept; icons only via `icons.js` |
| No over-engineering | pass | one palette module shared by Vuetify and the manifest is justified by R9 |
| Placeholders recorded, with what removes them | pass | none needed; `theme-switcher` is a follow-up |
| Snippets correct and secure | pass | verified in Vuetify 4.3.6: `defaultTheme: "system"` and `SUPPORTS_MATCH_MEDIA` (`composables/theme.js:263`, `util/globals.js:6`), `genOnColors` with `#FFF`/`#000`, `computedThemes` exposed, `VIcon` `aria-hidden: !hasClick`, `VBtn` color `activeColor ?? color` when active, `VListItem` color only when active; `vuetify` is inlined in `vitest.config.js`, so `vi.resetModules()` re-evaluates it; contrast figures recomputed (lowest: light secondary/warning tint over `surface-light` 4.64) |
| Risks identified | pass | APCA `on-*`, `surface-light` reuse, logo drift, low card/background contrast with a fallback |

## Required changes

None.

## Suggestions

- T2: `vi.unstubAllGlobals()` also removes the `ResizeObserver` and `visualViewport` stubs from `vitest.setup.js`; harmless in a spec that mounts nothing, but restoring only `matchMedia` (or noting it) avoids a trap if a mount is added later.
- Card separation in light mode (1.10:1 against the background) relies on the gap only; deciding on `border` or a deeper `surface-light` early in development may save a loop from task-testing.
- R8 maps to T1 only indirectly (on-primary contrast); the git grep plus the dark-mode check in task-testing cover the switcher itself.

## Decision

Approved: development can start.
