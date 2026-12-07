---
task: chores-crud-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: chores-crud-ui
roadmap_item: chores-crud-ui
---

# Scope: Add and edit a chore (core fields)

## Goal

On a Room page a member can add a custom chore and edit any chore of the room: title, repeat (every N days or once), minutes and assignee or shared pool, through the existing chore routes. The list and the Rooms cards update without a reload.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | An "Add chore" button in the Room page's chores section, also when the room has no chores, opens a chore dialog | Given a loaded room with 0 or more chores, when the user taps "Add chore", then an empty chore dialog opens with repeat "every 7 days", 15 minutes and "Shared pool" preselected |
| R2 | The dialog checks the core fields like the API before it sends anything: title trimmed 1–80 characters, repeat elastic (`everyDays` integer 1–365) or one-off, `minutes` integer 1–240, assignee one of the household's members (by name) or the shared pool | Given an empty title or 0 days or 241 minutes, when the user saves, then a translated message appears next to that field and no request is sent |
| R3 | Saving a new chore sends `POST .../chores` with `title`, `roomId`, `recurrence`, `minutes` and `assignee` only; the answered chore joins the room's list in due order, and the room's `choreCount` in the rooms store grows by 1 | Given valid input, when the user saves, then one POST is sent with exactly those fields, the dialog closes, the chore shows in the list with its due badge and the room's Rooms card shows one chore more, without a reload |
| R4 | Each chore row has an Edit action (at least 44 px, keyboard-reachable) that opens the same dialog prefilled with the chore's title, repeat, minutes and assignee | Given a chore, when the user taps its Edit action, then the dialog shows that chore's current values |
| R5 | Saving an edit sends `PATCH .../chores/:choreId` with only the changed core fields; with nothing changed the dialog closes without a request; the row is replaced by the answered chore, keeping due order | Given an edit that changes only the minutes, when the user saves, then the PATCH body is `{ minutes }` and the row shows the new minutes and the answered badge; given no change, no request is sent |
| R6 | A chore with a fixed rule shows its repeat as read-only "On fixed days" in the dialog and never sends `recurrence`; its other core fields stay editable | Given a seeded fixed chore, when the user changes its title and saves, then the PATCH body has no `recurrence` and the rule is unchanged |
| R7 | API errors: a 400 with `fields.title`, `recurrence`, `minutes` or `assignee` shows the translated message next to that field; any other failure (409 at 400 chores, 404, other 400, network) shows one translated message in the dialog; the stores change only after a success; one request at a time | Given a POST answered 409, when the user saves, then the dialog stays open with the general message and the list and counts are unchanged |
| R8 | Each chore row shows its repeat: "every N days" (elastic), "One-off" (once), "On fixed days" (fixed) | Given one chore of each type, when the Room page shows them, then each row shows the matching translated text |
| R9 | `RoomView.vue` drops to about 200 lines or fewer (VUE-1), for example by moving the chores section into its own component | Given the finished change, when `RoomView.vue` is measured, then it has at most about 200 lines and TD-appliance-delete-ui-F1 can be marked resolved |

## Out of scope

- Deleting a chore (follow-up `chore-delete-ui`).
- Effort, importance, notification level, appliance, action and first due day (`dueOn`) in the form: a new chore takes the API defaults (`effort` 2, `importance` 2, `notify` `digest`, no appliance, no action, due today); an edit never sends them, so they stay as stored (follow-up `chore-form-more-options`).
- Creating a fixed-rule chore or changing a rule; a human-readable text of the rule (follow-up `chores-fixed-rule-form`).
- Moving a chore to another room (follow-up `chore-move-ui`).
- A household-wide chore list: the "chore list" of the roadmap item is the per-room list that already exists; sorting it is `chores-multi-sort`.
- The full error-message pass for every form (`validation-messages`, roadmap item 29).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| One `v-dialog` for add and edit (as `ApplianceFormDialog`) | the pattern of D88 and D89; focus kept in the dialog; no new route | the form must stay under about 200 lines (VUE-1) | chosen, with the checks and body building in a pure helper |
| A separate page (`/rooms/:roomId/chores/new`) | room for many fields | a new route and navigation for four fields; differs from the room and appliance forms | rejected |
| After a write, put the answered chore into the store (POST and PATCH answer the chore with `due`) | no extra request; same as the room and appliance renames | the store must keep due order itself | chosen |
| Reload the chores store after each write (as an appliance add, D91) | order and badges always from the API | one more request and a loading flash for each save | rejected |
| Assignee names from `GET /households/:id` (`members`), which the chores store already requests | no API change, no new request | the store keeps one more field | chosen |
| A ready recurrence editor (Syncfusion `ejs-recurrenceeditor`) | full RRULE editing | commercial library, a second runtime dependency; fixed rules are out of scope | rejected |
| Vuetify `VDateInput` (in core since 4.1, installed 4.3.6) vs a native `type="date"` field for `dueOn` | `VDateInput` matches Vuetify; native gives `YYYY-MM-DD` directly, without a UTC shift | — | deferred to `chore-form-more-options` |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/date-input
- https://newreleases.io/project/npm/vuetify/release/4.1.0-beta.0
- https://newreleases.io/project/github/vuetifyjs/vuetify/release/v4.1.0
- https://ej2.syncfusion.com/vue/documentation/schedule/recurrence-editor

## Constraints and assumptions

- No API change: `POST` answers 201 and `PATCH` 200 with the chore as the list returns it (with `due`); `GET /households/:id` returns `members` (uid → `{ name, role }`).
- Vuetify 4.3.6 components only; no new dependency. All text in `ro` and `en` (VUE-5), touch targets at least 44 px, works at 360 px (VUE-6).
- Due order in the store: by `nextDueAt`, never-due last, as the API sorts (D28).
- A changed elastic `everyDays` reschedules from `lastDoneAt` on the server (D71), so an edited chore may become overdue; the row shows the answered badge.
- Catalog chores keep their stored title; an edit stores the typed text.

## Impact

- Code areas touched: new chore form dialog and a pure form helper in `web/src/components/` (or `web/src/`), a new chores section component, `views/RoomView.vue`, `components/ChoreRow.vue`, `stores/chores.js` (create, update, members), `stores/rooms.js` (chore count), `i18n/locales/rooms/{ro,en}.json`.
- Blast radius: low; web only, Room page and the two stores; the API is unchanged.
- Increment budget: fits after the split, estimated about 300 production lines in 8 files (dialog ~170, helper ~70, chores section ~60, ChoreRow ~25, stores ~40, RoomView ~10, minus the lines moved out of RoomView).

## Split and placeholders

The roadmap item (form with every field, chore list, delete) does not fit one increment. This task covers add and edit with the core fields; the rest becomes the follow-ups below. No placeholder is needed: fields left out of the form keep the API defaults or their stored values. TD-rooms-chores-views-3 (recurrence text only for elastic) is partly resolved: once and fixed get a generic text; the rule's own text moves to `chores-fixed-rule-form`.

## Follow-ups

- chore-delete-ui: delete a chore from its row, with a confirmation (`DELETE .../chores/:choreId`, `choreCount` − 1).
- chore-form-more-options: effort, importance, notification level, appliance and first due day (`dueOn`) in a "More options" section of the chore form.
- chores-fixed-rule-form: create and edit fixed rules (weekly weekdays, monthly day) and show the rule as text in the row.
- chore-move-ui: move a chore to another room from the edit form (both rooms' counts).

## Open questions

- None
