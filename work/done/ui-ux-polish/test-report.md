---
task: ui-ux-polish
artifact: test-report
round: 1
tested_commit: 5d2b87c
verdict: pass            # pass | fail
---

# Test report: ui-ux-polish, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro (Git Bash); `npm ci` in `api/` and `web/`
- Firestore, Auth and Storage emulators in memory (`demo-household-cleaning`, no import or export), `seed.js` (catalog) and `seed/cli.js` (demo households); API `node src/server.js` on 3000 and Vite dev on 5173 with the environment of `web/playwright.config.js` (no `api/.env`, no `web/.env.local`)
- Browser: Chromium driven by the Playwright MCP tool, viewport 360×780 (layout width 345 after the scrollbar); signed in as `demo-apartment-1` through the Auth emulator popup

## Automated tests

- Clean install, build (built), lint (no problems) and test command: API 234 passed, 0 failed, 0 skipped; web 37 files, 270 passed, 0 failed, 0 skipped
- e2e (`npm --prefix web run test:e2e`): exited with code 0

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`icons.spec.js`: "gives every catalog room type, appliance and action its own icon", "gives a missing, custom or prototype key the generic icon of its kind") | pass |
| T2 | yes (`icons.spec.js`: "draws the select arrow as an inline SVG path") | pass |
| T3 | yes (`RoomsView.spec.js`: "shows the room-type icon and the overdue and due-today counts with the need edge") | pass |
| T4 | yes (`RoomView.spec.js`: "shows the room-type and appliance icons, and an icon on each action button with its text") | pass |
| T5 | yes (`ChoreRow.spec.js`: "shows the action icon, or the generic one …", "shows an icon on the overdue chip and a drawn ⋮ …") | pass |
| T6 | yes (`TodayView.spec.js`: "shows a plan row's action icon, and the icon and text of its Done button") | pass |
| T7 | yes (`BaseState.spec.js`: "shows a hidden icon above the text …", "shows the spinner, not an icon, while loading") | pass |
| T8 | yes (all 37 web spec files, incl. the check-off checkbox and navigation SVG tests) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, T8; E6, E8, E10 | pass |
| R2 | T1; E1, E4, E7 | pass |
| R3 | T3, T4; E1, E5 | pass |
| R4 | T5, T6; E4, E7, E9 | pass |
| R5 | T4, T5, T6; E2, E5, E6, E9 | pass |
| R6 | T3; E2, E3, E13 | pass |
| R7 | T5; E4, E9 | pass |
| R8 | T7; E11, E12 (loading: the 48 px spinner, as the critique accepted) | pass |

## Exploratory checks

Icon checks compare the first 20 characters of each drawn `svg path` `d` with the `@mdi/js` constant printed by `node`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/rooms` (7 seeded rooms) | each card title shows its room-type icon | Baie Shower, Balcon Balcony, Birou Desk, Bucătărie SilverwareForkKnife, Dormitor BedKingOutline, Hol Door, Sufragerie SofaOutline | pass |
| E2 | `/rooms`: need text and edge | text with counts; red edge with overdue, orange with only today; none without | "1 întârziată · 1 azi", "1 azi", "2 întârziate", "5 întârziate · 1 azi", "1 întârziată · 2 azi", "1 azi"; `need-overdue` 4 px rgb(176,0,32), `need-today` 4 px rgb(251,140,0); Hol (only upcoming) no text, no edge; "Adaugă o cameră" with Plus icon (screenshot) | pass |
| E3 | Compare E2 with the chips on `/chores` | counts equal per room | equal for all 7 rooms (e.g. Bucătărie 5 Întârziată + 1 Azi) | pass |
| E4 | `/chores` rows | action icon before each title, `aria-hidden`; Overdue/Today chips with icon, Upcoming without | 56 rows; wipe Spray, vacuum VacuumOutline, descale WaterOutline; `aria-hidden="true"`; Întârziată AlertCircleOutline, Azi CalendarToday, În curând none | pass |
| E5 | `/rooms/kitchen` | title icon, appliance chip icons, button icons with text, 44 px | `h1` "Bucătărie" + SilverwareForkKnife (`aria-hidden`); Frigider FridgeOutline and 8 more chips with icons; Redenumește PencilOutline, Șterge DeleteOutline, Adaugă aparat Plus, Adaugă o treabă Plus, all 44 px high | pass |
| E6 | Kitchen: a row ⋮, a chip menu, "Adaugă o treabă" + "Mai multe opțiuni" | ⋮ drawn, menus with icons, select arrows drawn | 17 ⋮ buttons DotsVertical, 44×44, `aria-label` "Acțiuni pentru …"; row menu Editează/Șterge and chip menu Redenumește/Șterge with icons; 3 selects (Cine o face, Notificări, Aparat) with MenuDown, 24 px | pass |
| E7 | Save a custom chore "TestTIC udă florile" (no catalog action) | generic chore icon | Broom | pass |
| E8 | "Adaugă o cameră": type select, pick Cămară, long name, save | arrow drawn; pantry icon on the new card | MenuDown arrow; 9 types; card shows CupboardOutline, "1 azi" | pass |
| E9 | `/` (Today) | row action icons, Done with icon, text and `aria-label`, ⋮ drawn, chips with icon | icons Spray, Broom, …; "Gata" + Check, `aria-label` "Gata: <title>", 44 px; ⋮ DotsVertical; Întârziată and Azi chips with icons | pass |
| E10 | Today → "Bifează o cameră" → pick Baie | select arrow and checkboxes drawn (KI-today-room-checkoff-1) | MenuDown arrow; checkboxes drawn, 2 ticked (due ones), 3 empty (screenshot) | pass |
| E11 | `/nu-exista` and `/rooms/nu-exista` | empty state with its icon above the text | `role="status"`, InboxOutline 48 px, `aria-hidden="true"`, message below | pass |
| E12 | `/chores` with the chores request stubbed 500, then delayed 4 s; Rename room with PATCH stubbed 500 | error icon; spinner while loading; inline dialog error legible | `role="alert"`, AlertCircleOutline 48 px, message and "Încearcă din nou"; loading: 48 px spinner, `aria-hidden`, "Se încarcă…"; dialog: icon above the message, buttons still visible (screenshot) | pass |
| E13 | Switch to EN on `/rooms` | English need texts | "1 overdue · 1 today", "2 overdue", "5 overdue · 2 today", "1 today" … | pass |
| E14 | Long room name (55 characters) on a 345 px card (review F1) | name truncated with "…" | title `scrollWidth` 636 vs `clientWidth` 309: clipped mid-word ("TestTIC cămara cea foarte") with no "…"; no page overflow | minor, recorded |
| E15 | `/`, `/rooms`, `/rooms/balcony`, `/rooms/kitchen`, `/chores` at 360 px | no horizontal scroll | `scrollWidth` = `clientWidth` (345) on each | pass |

Not checked: the long-named room's own page (its `h1` is now flex). Console: one error, from the stubbed PATCH 500 in E12. README manual checks (web) exercised in part through the checks above: 8, 10, 13, 14, 15, 16, 17, 19, 21 (chores load only), 23; the others do not touch this task. Temporary data (the TestTIC chore and room) lived in the in-memory emulators, gone when they stopped; the browser tool's log folder was deleted.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Review F1 (accepted as debt): a long room name on a Rooms card is clipped mid-word without "…", since the card title became `d-flex`; fix: wrap the name in `<span class="text-truncate">` (E14) | minor |
| Room page chore rows are `<li>` in a plain `<ul>` (`RoomChores.vue`, `ChoreRow.vue`, before this task), so a "•" bullet shows before the new action icon; `/chores` and Today do not show it | low |

## Decision

Pass: continue with task-gitops.
