---
task: ui-known-issue-fixes
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: ui-known-issue-fixes, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R2 Step 1, R3 Step 2, R4 Step 3, R5 Steps 4–6, R6 Step 4 (Cancel and catch emit nothing) |
| One logical increment; existing behavior keeps working | pass | route names and paths kept; `pick(wrapper, ...days)` stays compatible with the two-date calls |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 45–55 production lines in 8 files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T8 cover R1–R6; T8 extends the existing Cancel and 500 tests |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 170 lines; snippets only for the route and the focus logic |
| Follows `docs/standards/` (rule IDs) | pass | VUE-4 guard still reads merged `to.meta`; `curly: all` noted for Step 6 |
| Consistent with `docs/ARCHITECTURE.md` | pass | web only; no API or data change |
| No over-engineering | pass | no new component; `AppNavigation.vue` left unchanged |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | see verification below |
| Risks identified | pass | `route.matched`, jsdom without animation frames, second click on the same day |

Verified in `node_modules`:

- Vue Router 5.6.1 `useLink` `activeRecordIndex` (`RouterLink-*.js:343`): an empty-path child shares its parent's path, so on `/rooms/:roomId` the link to `/rooms` resolves to the parent's index and `isActive` is true; `includesParams` passes (the link has no params).
- Vuetify 4.3.6 `useLink` (`composables/router.js`): without `exact`, colour and `aria-current="page"` follow `isActive`.
- `VMenu` forwards `VOverlay`'s `activatorEl` (`forwardRefs`); `VDialog` itself uses `overlay.value?.activatorEl?.focus()`.
- `focusTrap.js` `captureOnFocus`: waits one `requestAnimationFrame`, then acts only while `isActive.value`; `VDialog`'s close watch focuses `activatorEl`, absent here. The "close, then emit" order in Step 4 is therefore sufficient.
- `chores.remove` filters the chore out after a 2xx or a 404 and rethrows otherwise, so `deleted` fires exactly when the row goes.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- Step 6: `deletedIndex` is taken when the dialog opens; if the list changes before Confirm (another member's edit arriving through the store), the index can point one row off. The `?? list[deletedIndex - 1]` and Add chore fallbacks keep the focus on a valid control, so this needs no change; a short comment is enough.
- T4: one language for the hint may be enough if the locale-key parity test already guards `ro.json` and `en.json`.

## Decision

Approved: development can start.
