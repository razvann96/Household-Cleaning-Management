---
task: today-ui
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: today-ui
roadmap_item: today-ui
---

# Scope: Today page with the daily plan, one-tap Done and Undo

## Goal

A signed-in member opens Today and sees the chores that fit today's time budget, marks one done with one tap, and can undo it right after. Until now, Today is a "coming soon" placeholder.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The `today` route (`/`) shows a new `TodayView` instead of the placeholder | Given a signed-in member with a household, when `/` opens, then the Today page renders and not the "coming soon" state |
| R2 | The page loads `GET /households/:id/plan/today` for the current household and shows the day's budget, used and left minutes | Given a plan with budget 30 and used 10, when it loads, then the summary shows 20 of 30 minutes left |
| R3 | Each planned chore is a row with its title, room name, minutes, due badge (text, not only colour) and a Done button of at least 44 px, labelled with the chore's title | Given a plan with 2 chores, when it loads, then 2 rows show those fields and a Done button named after each chore |
| R4 | `later` chores sit in a collapsed "If you have more time (N)" section with the same rows; no section when `later` is empty | Given 3 later chores, when the page loads, then the section header shows 3 and the rows appear only after it is expanded |
| R5 | Done sends `POST .../chores/:choreId/completions` with `{ status: "done" }`; the row leaves at once and the plan is fetched again | Given a planned chore, when Done is tapped, then one POST is sent, the row disappears and a second plan GET follows |
| R6 | After a success, a snackbar "<title> done" offers Undo for about 8 s; Undo sends `DELETE .../completions/:completionId` and fetches the plan again | Given a check-off just made, when Undo is tapped, then the DELETE names the returned completion ID and the plan is fetched again |
| R7 | A failed check-off keeps the row and shows one translated message; a 409 (already completed today) fetches the plan again and says so | Given the POST answers 500, then the row stays and the error shows; given 409, then the plan is fetched again and the "already done today" message shows |
| R8 | A failed undo shows one translated message; a 404 (completion already gone) counts as undone | Given the DELETE answers 404, then no error shows and the plan is fetched again |
| R9 | A row's Done is disabled while its request runs (no double completion) | Given a pending POST, when Done is tapped again, then no second POST is sent |
| R10 | Loading, error (with Retry) and empty ("Nothing due today") states, as on the Rooms pages | Given the plan GET fails, then the error and a Retry button show; given empty `chores` and `later`, then the empty text shows |
| R11 | All new text in Romanian and English | Given the language is EN, then every new label of the page is English, and RO likewise |

## Out of scope

- Partial, skipped and postponed, and "did it yesterday" → `today-more-states`.
- Whole-room check-off → `today-room-checkoff`.
- Undo after the snackbar closes or after a reload (no list of today's completions in the API) → `history-infinite-scroll`.
- Entering the real minutes at check-off (the chore's own minutes are used); API changes of any kind.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Undo in a Vuetify `v-snackbar` (actions slot) | standard for reversible actions, no dependency, no dialog fatigue | gone after ~8 s or a reload | chosen |
| "Done today" section with Undo per item | undo stays longer | lost on reload without a new API GET | rejected |
| Confirmation before Done | prevents mistakes | slows the most frequent action; Done is reversible | rejected |
| Refetch the plan after each write | server stays the only ranker and packer (D80–D82); a later chore can move up | one GET per tap | chosen |
| Update the plan locally | no request | copies the packing logic; a later chore never moves up | rejected |
| `later` collapsed and checkable / hidden / always open | collapsed: calm and still usable | — | collapsed chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/snackbar (timeout, actions slot, timer pause on hover/focus)
- https://m2.material.io/design/communication/confirmation-acknowledgement.html (no confirmation for reversible actions)
- https://smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces (undo vs. confirm)
- https://dev.to/137foundry/how-to-choose-between-confirmation-dialogs-undo-windows-and-soft-delete-patterns-1opj

## Constraints and assumptions

- API routes exist and stay unchanged: plan (daily-plan-api), completion POST (completions-api), undo DELETE (completions-undo). The POST answers `{ completion, chore }`.
- Vuetify 4, Pinia setup store, all calls through `api/http.js` (VUE-2, VUE-3); i18n files per feature (VUE-5).
- The Rooms pages reload the chores store on mount, so Today needs no sync with it.
- The plan shows the caller's and the shared pool's due chores (D82); any member may complete them (D77).

## Impact

- Code areas touched: `web/src/router/index.js`, new `views/TodayView.vue`, a new plan row component, a new `stores/plan.js`, `i18n/locales/today/{ro,en}.json`.
- Blast radius: low. A new page and store; the existing pages and the API are unchanged.
- Increment budget: fits (about 250 production lines, 5–6 files, no new dependency).

## Split and placeholders

The roadmap item is split into three slices: this task (plan, Done, Undo), then `today-more-states` and `today-room-checkoff`. No code placeholder is needed. The History route keeps `PlaceholderView` (TD-web-layout-shell-1 stays open for History only).

## Follow-ups

- today-more-states: a ⋮ menu per row with partial, skipped, postponed (pick the day) and "did it yesterday".
- today-room-checkoff: tick a room's chores, done or skipped, with an optional total time (D79).

## Open questions

- None
