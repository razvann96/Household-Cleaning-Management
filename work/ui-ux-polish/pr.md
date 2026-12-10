---
task: ui-ux-polish
artifact: pr
branch: ui-ux-polish
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/48
---

# feat(web): icons and clearer visual states

## Summary

People recognise rooms, appliances and chores at a glance by their icons, and each room card shows how many of its chores are overdue or due today. Vuetify's built-in icons (select arrows, checkboxes) are now drawn as inline SVG, which fixes the missing dropdown arrows (KI-today-room-checkoff-1). UI only: no new data and no API change.

## Changes

- `web/package.json`: `@mdi/js` `^7.4.47`, the task's one runtime dependency (named path imports, tree-shaken).
- `web/src/plugins/vuetify.js`: global icon set `vuetify/iconsets/mdi-svg` (`defaultSet: "mdi"`); the stroke-only component icons of the navigation and the room check-off checkbox are unaffected.
- `web/src/icons.js` (new): `@mdi/js` paths for the 9 room types, 15 appliances and 10 actions of the catalog, plus `UI_ICONS` and `DUE_ICONS`; `iconOf(kind, key)` returns the kind's generic icon for a custom, missing or prototype key.
- `BasePage.vue`: optional `icon` before the page title; `BaseState.vue`: a 48 px icon above the empty and error messages, a 48 px spinner while loading.
- `RoomsView.vue`: room-type icon on each card, Add-room icon, and a need indicator ("2 overdue · 1 today", RO/EN) with a red (overdue) or orange (today) start edge; texts in `i18n/locales/rooms/{ro,en}.json`.
- `RoomView.vue`, `RoomChores.vue`: room icon in the title, appliance icons on the chips, icons on Rename, Delete, Add appliance and Add chore, and in the chip menu.
- `ChoreRow.vue`, `PlanRow.vue`: action icon before the title, icons on the Overdue and Today chips, on Edit, Delete and Done, and a drawn ⋮ on the row menu button.
- Decorative icons are `aria-hidden`; every button keeps its text or `aria-label` and its 44 px target.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks at 360 px, with the emulators, the seeded demo households, the API and the web app running as in `README.md`:

- `/rooms`: each card shows its room-type icon; rooms with overdue or due-today chores show the counts and a coloured edge, matching the chips on `/chores`; a room with only upcoming chores shows neither.
- `/rooms/kitchen`: icon in the title, on the appliance chips and on the action buttons; ⋮ menus drawn; the selects in "Add chore" show their dropdown arrow.
- `/chores` and Today: action icons before each title, icons on the Overdue and Today chips and on Done; a custom chore shows the generic broom icon.
- Today → "Check off a room": select arrow and checkboxes drawn.
- An unknown route shows the empty-state icon; a failed request shows the error icon.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

Tests: API 234 passed, web 270 passed (37 files), lint and build clean, e2e exited 0.

## Tech debt

- None in `tech-debt.md`. Accepted in review, to record in `docs/KNOWN_ISSUES.md` / `docs/TECH_DEBT.md`:
  - F1: a long room name on a Rooms card is clipped mid-word without "…" since the card title became `d-flex` (fix: wrap the name in `<span class="text-truncate">`).
  - F2: `ROOM_ICONS`, `APPLIANCE_ICONS`, `ACTION_ICONS` are exported but unused outside `icons.js`.
  - F3: Romanian counts from 20 on need "de" ("20 de întârziate"), as for the existing `card.chores` key.
- Found in testing (predates this task): chore rows on the room page are `<li>` in a plain `<ul>`, so a "•" bullet shows before the action icon.

## Follow-ups

- ui-gestures: long-press on appliance chips and chore rows opens their menu; swipe right on a plan row records Done, with the existing Undo.
