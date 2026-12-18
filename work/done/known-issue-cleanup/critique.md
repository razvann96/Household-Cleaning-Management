---
task: known-issue-cleanup
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: known-issue-cleanup, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 map to Steps 1–7; tests T1–T8 and checks M1–M3 cover each one (R7 through M1, R5 through the existing tests) |
| One logical increment; existing behavior keeps working | pass | five independent web fixes; `@deleted="focusAfterDelete"` and `send()` keep their behavior |
| Within the increment budget (files, lines, dependencies) | pass | my estimate: about 50–60 production lines; 7 code files plus 4 i18n JSON files (11), at "about 10" as the scope accepted; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement; T3 covers both resets of R3; commands match `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 190 lines; snippets only for the chip CSS, the focus watcher and the empty branch |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5 (texts in i18n, no `seed:catalog` hint), VUE-6 (44 px chip and Later button); VUE-1: `RoomView.vue` (214 lines) grows by a few lines, already TD-realtime-other-pages-1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | web only; `BaseState type="empty"` reused; no API or data change |
| No over-engineering | pass | native `title`, no tooltip, no retry button, no dialog change |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | see verification below |
| Risks identified | pass | focus trap timing (M3), `.v-chip__content` dependency (M2), `title` on touch (accepted in scope) |

Verified against the code:

- `ChoreDeleteDialog.confirm()` awaits `chores.remove` (which filters the chore out of the store, `stores/chores.js:149`), then calls `close()`, then emits `deleted`; so after `nextTick` the opener's row has unmounted, `setRow` removed it from `rows`, and the watcher does nothing (R5 holds).
- Vuetify 4.3.6 `VOverlay` adds a `window` `keydown` listener while active and sets `isActive = false` on Escape; T5's `window.dispatchEvent` reaches it. `returnFocusToActivator` has no activator here, so it does not compete with the watcher.
- `.v-chip__content` is `display: inline-flex` with no `min-width` or `overflow` in `VChip.css`; Step 2's `min-width: 0` plus the M2 fallback (`overflow: hidden`) is right.
- `save()` in `AwayPeriodSettings.vue` returns after `checkRange` without resetting `saved`/`failure`; `clear()` goes through `send()`, which does.
- `vite.config.js` has `navigateFallbackDenylist: [/^\/api\//]`; `UpdateSnackbar.vue`'s comment promises a close without reload that has no control; `OnboardingView.vue` has `templates = ref([])` and renders an empty `v-row` when the list is empty.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | — | — |

## Suggestions

- Context cites `RoomsView.vue:95-98` for the card title; it is at lines 146–149. Use the right lines in the dev log.
- T5 is the first test in the suite that dispatches Escape on `window`; if it turns out flaky in jsdom, folding it into T4 (as the plan allows) is fine.

## Decision

Approved: development can start.
