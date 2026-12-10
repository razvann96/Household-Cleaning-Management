---
task: web-theme
artifact: test-report
round: 1
tested_commit: 3d6b751
verdict: pass            # pass | fail
---

# Test report: web-theme, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog` and `seed` (demo-apartment, signed in as `demo-apartment-1`); API and Vite dev server with `.env` files from the examples (deleted afterwards); Playwright 1.65 headless Chromium, `ro-RO`, Europe/Bucharest

## Automated tests

- Clean install (`npm ci` in both parts) and test command: API 234 passed, web 276 passed (38 files), 0 failed, 0 skipped
- Lint: no problems; build: passes, `dist/manifest.webmanifest` has `theme_color` `#2A6762` and `background_color` `#F8FAF9`; e2e smoke: 1 passed
- Preconditions: review round 1 `approved` at `ec59b40`; `git diff ec59b40 HEAD -- . ':!work'` prints nothing

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (4 tests: light, dark × on-colours, tonal text on `surface-light`) | pass |
| T2 | yes ("on a device in dark mode starts with the dark theme") | pass |
| T3 | yes ("shows each detail as its own item after a hidden icon") | pass |
| T4 | yes (ChoresView "lists every chore once with its details and room link") | pass |
| T5 | all web unit specs, e2e smoke | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1; E4, E5, E7, E8, E12 (light, measured in the page) | pass |
| R2 | T1, T2; E1, E2, E16, E17 | pass |
| R3 | E7 (both layouts, both themes) | pass |
| R4 | E3, E10 | pass |
| R5 | E12, E14 | pass |
| R6 | T3; E4, E18 | pass |
| R7 | T4; E5, E9 | pass |
| R8 | T1; E8; hex grep in `.vue` prints nothing (review) | pass |
| R9 | build check (manifest `theme_color` `#2A6762`) | pass |

## Exploratory checks

Each check marked "×4" ran in light and dark at 360 px and 1280 px. Contrast was measured on the rendered page (text alpha composited over the effective background; tonal parts with their 12 % tint).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Signed out, device dark, open `/rooms` | redirect to sign-in, dark theme | `/sign-in?redirect=/rooms`, `v-theme--dark` | pass |
| E2 | Open `/chores` with the device scheme set (×4) | theme matches the scheme on load | light / dark as set | pass |
| E3 | All chores rows (×4) | each row a separate card with a gap | 56 `li.v-card`, 8 px gaps, 1 px border, 8 px radius, bg `#E6F1EE` / `#1E2D2B` | pass |
| E4 | First chore row's details (×4) | separate items, `aria-hidden` icons, AA text | 5 items (minutes, effort, repeat, last done, importance), icons hidden; 5.49:1 light, 7.79:1 dark | pass |
| E5 | Room chip on All chores (×4) | chip link, no underline, 44 px target, no nested control, AA | "Bucătărie" → `/rooms/kitchen`, 44 px, no underline, 0 nested; 4.66:1 light, 5.72:1 dark | pass |
| E6 | Horizontal scroll on All chores, Room, Today, History (×4) | none | none | pass |
| E7 | Navigation, current page (×4) | tinted surface; active item primary, bold and Vuetify-active | bottom bar / drawer bg `surface-light`; active item = primary, weight 700, active class, ≥ 48 px; 4.8:1 light, 6.07:1 dark; inactive items neutral | pass |
| E8 | Language switcher, active button (×4) | readable (AA) | white on `#2A6762` 6.53:1; black on `#7CCFC4` 11.58:1 | pass |
| E9 | Click the room chip (1280 px, both themes) | Room page opens | `/rooms/kitchen` | pass |
| E10 | Room page `/rooms/kitchen` (×4) | card rows with gaps, no indent or marker | 17 cards, 8 px gaps, `ul` padding-left 0, `display: block` | pass |
| E12 | Today (×4) | card rows; Done text AA on the card | 3 cards, 8 px gaps; tonal Done 4.8:1 light, 6.07:1 dark, 44 px | pass |
| E14 | History (×4) | card rows with gaps | 20 cards, 8 px gaps within a day | pass |
| E16 | On All chores switch the device scheme light → dark without reload | theme follows | light → dark | pass |
| E17 | Dark, Room → "Adaugă o treabă", empty title, Save | fields and message readable | message 9.67:1, filled field text 16.5:1, nothing sent | pass |
| E18 | Switch to EN on All chores | meta items in English | "5 min \| Effort 1/3 \| Every 3 days \| Last done Dec 2, 2026" | pass |
| E19 | Browser console during all checks | no errors | none | pass |
| E20 | Screenshots of every page in both themes, by eye | calm, rows visibly separate, chips and badges legible | as expected; a History screenshot taken during the drawer's entry transition showed content under the drawer, but after settling `v-main` has 240 px padding and the page is correct | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
