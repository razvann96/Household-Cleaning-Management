---
task: today-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: today-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 each map to a step and a test; R7/R9 behaviour is broken by C1 |
| One logical increment; existing behavior keeps working | pass | `App.spec.js` `/` heading test holds: TodayView renders `BasePage` in every state, as RoomsView does for `/rooms` |
| Within the increment budget (files, lines, dependencies) | pass (tight) | own count with one-attribute-per-line templates: store ~90, view ~145, row ~55, router 3 → ~295 code lines, ~335 with the JSON; 6 files; no dependency. C2 removes a few lines |
| Testable: essential tests mapped to requirements, commands given | pass | see the suggestion on overlap |
| Concise: under about 200 lines, snippets only for critical parts | pass | 203 lines |
| Follows `docs/standards/` (rule IDs) | fail | C2 (VUE-5, VUE-6) |
| Consistent with `docs/ARCHITECTURE.md` | pass | server stays the only ranker and packer (D80–D82); verified: plan shape `{ day, budget, used, left, chores, later }` (`api/src/plan.js:96`), POST 201 `{ completion, chore }` / 409 (`routes/households.js:605–618`), DELETE 204 / 404 (`:632–638`), completion ID `<choreId>--<day>` |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none new; TD-web-layout-shell-1 narrowed to History |
| Snippets correct and secure | fail | C1 |
| Risks identified | pass | snackbar remount verified: `VSnackbar` starts its timer in `onMounted` when active |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1, `fetchPlan` (`keep` filter); T6 | The filter drops every chore with a POST still running from every answer, not only from stale ones. Trace: Done on A → A's refresh GET in flight → Done on B → the GET answers: B's row vanishes while its POST runs (R9 says it stays, disabled); if B's POST then fails, the row is gone while the error shows (R7 says it stays), until the next visit. The `latest` guard alone already covers the stale case: every successful POST calls `drop()` and then `refresh()`, which bumps `latest` synchronously, so any GET started before the write is discarded | Remove the `keep` filter (the `latest` guard is enough) or exempt chores with a POST running; state the reasoning in one line. Add to T6 (or a store test) that a chore with a POST pending stays in the plan after another chore's refresh answers |
| C2 | Step 3, message `v-alert ... closable` | Vuetify's alert close button is an `x-small` icon button (`VAlert.js`), well under 44 px (VUE-6), and its `aria-label` comes from Vuetify's own locale (`$vuetify.close`), not from vue-i18n: `createAppVuetify` sets no locale adapter, so a Romanian page gets an English label (VUE-5) | Drop `closable` (the message already clears at the next Done or Undo), or give a 44 px close button with a translated label through the `close` slot |

## Suggestions

- Romanian Done button: the visible text "Gata" is not part of its accessible name "Marchează {title} ca făcută" (WCAG 2.5.3, label in name; voice users say what they see). For example `doneLabel` = `Gata: {title}` / `Done: {title}`.
- Undo appears only after the refresh GET, since `complete` awaits `refresh()` before returning the completion. Starting the refresh without awaiting it (errors already swallowed) shows the snackbar sooner.
- Context says the due badge is "reused, not copied", but Step 2 copies the `DUE_COLORS` map; say so, or export it from one place.
- Store tests T2, T4, T5 and view tests T9–T11 check the same behaviour twice (TEST-3). Keep the store tests for what the view cannot see (T3, T6) and the view tests for the rest, or the reverse.

## Decision

changes-requested: run task-planning again for C1 and C2.
