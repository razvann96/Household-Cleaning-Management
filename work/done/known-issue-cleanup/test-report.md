---
task: known-issue-cleanup
artifact: test-report
round: 1
tested_commit: 6133e92
verdict: pass            # pass | fail
---

# Test report: known-issue-cleanup, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13, Windows 11 Pro (10.0.26300)
- Firestore, Auth and Storage emulators in memory (project `demo-household-cleaning`, firebase-tools from `api/`); API and Vite dev server started by Playwright (`web/playwright.config.js`); headless Chromium for the browser checks
- E7, E9: production build (`vite build`, demo Firebase config) served by `vite preview` on 4173

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: ok; test: 782 passed (API 263, web 519 in 62 files), 0 failed, 0 skipped; lint: no problems (on the clean tree)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes: `RoomsView.spec.js` "cuts a long room name with "…" and keeps it whole in the title" | pass |
| T2 | yes: `RoomView.spec.js` "cuts a long appliance name with "…", keeps it whole in the title and still opens the menu" | pass |
| T3 | yes: `AwayPeriodSettings.spec.js` "hides Saved and an earlier failure when a new Save stops at a field error" | pass |
| T4, T5 | yes, merged as the plan allows: `RoomView.spec.js` "returns the focus to the opening row's menu after Cancel and after Escape" | pass |
| T6 | yes: the two existing focus-after-delete tests in `RoomView.spec.js` | pass |
| T7 | yes: `UpdateSnackbar.spec.js` "closes without a reload on Later" | pass |
| T8 | yes: `OnboardingView.spec.js` "shows an empty state with the invite hint, and no cards or form, without templates" | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E2 | pass |
| R3 | T3, E3, E4 | pass |
| R4 | T4/T5, E5 | pass |
| R5 | T6, E6 | pass |
| R6 | T7, E7 | pass |
| R7 | M1, E9 | pass |
| R8 | T8, E8 | pass |

## Exploratory checks

Signed in through the Auth emulator popup with a new account; a Studio household; data in the in-memory emulators.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E8 | Firestore emptied (no catalog), new account opens `/onboarding` at 360 px; RO, then EN; then `seed:catalog` and reload | empty message and invite hint in both languages, no cards or name field; templates after seeding | RO "Încă nu sunt disponibile modele de locuință." + invite hint; EN "No home templates are available yet." + "If someone already uses the app, ask them for an invite link…"; 0 cards, 0 name field, page width 360; after the seed 3 cards and no hint | pass |
| E1 | Rename a room to 60 characters, `/rooms` at 360 px | name ends in "…" inside the card, icon kept, `title` = full name | span `scrollWidth` 604 > `clientWidth` 251, `text-overflow: ellipsis`, name right edge 328 < card 344, icon 33 px, `title` equal, page width 360; screenshot shows "Camera de zi foarte lun…" | pass |
| E2 | Rename an appliance to 60 characters, Room page at 360 px, tap the chip | chip inside the page, "…", `title` = full name, menu opens | chip 16–344 px, 44 px high, icon kept, span 370 > 286 with ellipsis, `title` equal, page width 360; Rename and Delete visible after the tap | pass |
| E3 | Settings › Away: save 20.12–30.12.2026, then type a 91-day range (20.12.2026–20.03.2027) and Save | "Saved." gone, only the field error, no second PATCH | "Saved." shown after the first Save (1 PATCH); after the 91-day Save: 0 "Saved.", "O absență durează cel mult 90 de zile." by the field, still 1 PATCH | pass |
| E4 | PATCH `/api/me` stubbed to 500: Save a valid range, then a 91-day range and Save; then Clear (unstubbed) | failure alert shown, then hidden with the field error; Clear works | alert "…nu a putut fi salvată. Serverul a avut o problemă…" shown, then gone with the field error; Clear shows "Nicio perioadă de absență." and "Saved." | pass |
| E5 | Room with 8 chores, keyboard: focus the 2nd ⋮, Enter, Delete (Enter), Cancel (focused, Enter); again with Escape; again with a click outside the dialog | focus back on the 2nd row's ⋮, focus ring visible | after Cancel, Escape and the outside click the active element is the 2nd ⋮ ("Acțiuni pentru Dezinfectează dușul"), `:focus-visible` true; the screenshot shows the ring | pass |
| E6 | Same row, confirm the delete | focus on the next row's ⋮ (existing rule) | row gone, focus on "Acțiuni pentru Dezinfectează toaleta", the former 3rd row | pass |
| E7 | Built app on 4173, worker in control; `dist/sw.js` changed, reload: snackbar; press Later; reload in EN; press Reload | snackbar closes without a reload; new version waits; texts in RO and EN; Reload activates it | RO "Este disponibilă o versiune nouă · Mai târziu · Reîncarcă", Later 44 px high; after Later: hidden, no navigation, page marker kept, worker still waiting; next visit EN "New version available · Later · Reload"; Reload: no waiting worker, no snackbar | pass |
| E9 | Built app with the worker in control: navigate to `/rooms`, `/__/auth/handler`, `/__/firebase/init.json`, `/api/health` | only `/rooms` answered by the worker | `/rooms` from the service worker; `/__/auth/handler`, `/__/firebase/init.json` and `/api/health` from the network | pass |
| M1 | `grep -o 'denylist:\[[^]]*]' web/dist/sw.js`; the regexes against `/__/auth/handler`, `/api/x`, `/rooms` | `denylist:[/^\/api\//,/^\/__\//]`; matches, matches, no match | as expected | pass |

The browser checks ran from a temporary Playwright script and two node scripts, deleted afterwards; the emulators kept their data in memory only, the preview server was stopped.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
