---
task: ui-themes
artifact: test-report
round: 1
tested_commit: 98caff6
verdict: pass            # pass | fail
---

# Test report: ui-themes, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage, project `demo-household-cleaning`) in memory, seeded with `seed:catalog` and `seed`; API on 3000 and Vite dev server on 5173 started with the environment of `web/playwright.config.js` (no `.env` files); Chromium through the Playwright MCP browser

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`) and test command: API 237 passed, 0 failed, 0 skipped; web 340 passed (45 files), 0 failed, 0 skipped
- lint: no problems; build: built, `web/dist/manifest.webmanifest` has `"theme_color":"#2A6762"`

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`me.test.js` "stores the theme and GET returns only palette and mode") | pass |
| T2 | yes (`me.test.js` "rejects an invalid theme with 400 and changes nothing") | pass |
| T3 | yes (`me-export.test.js`, seeded `{ sage, dark }` in `profile.theme`) | pass |
| T4 | yes (`vuetify.spec.js`, both AA tests × 3 palettes × light/dark) | pass |
| T5 | yes (`vuetify.spec.js` "applies a chosen palette and mode, and the default for unknown names") | pass |
| T6 | yes (`household.spec.js`, preferences of the load and of a PATCH answer) | pass |
| T7 | yes (`App.spec.js` "applies the profile's theme once the guard loads it") | pass |
| T8 | yes (`AppearanceSettings.spec.js` "applies a picked palette at once and saves it with the mode") | pass |
| T9 | yes (`AppearanceSettings.spec.js` "brings back the previous choice and shows an error when the save fails") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4; E10 | pass |
| R2 | T1, T2, T3; E1–E8 | pass |
| R3 | T8; E9–E12, E16–E18 | pass |
| R4 | T6, T7; E11, E20 | pass |
| R5 | T9; E13–E15 | pass |
| R6 | build + `grep` of the manifest (above) | pass |
| R7 | assigned to task-doc-updates by the scope; nothing to check before that phase | not verified (checked in task-doc-updates) |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/me` as `demo-apartment-2` (no theme saved) | no `theme` | no `theme` | pass |
| E2 | `PATCH /api/me` with palette `neon`, mode `dim`, an extra key, a missing key, `null`, a string, an array, palette `toString` | 400 each, `fields.theme` "Give palette (teal, sage, lavender) and mode (light, dark, system)" | 400 each, that field error | pass |
| E3 | `GET /api/me` after E2 | still no `theme` | no `theme` | pass |
| E4 | `PATCH` `{ theme: { lavender, light }, evil: 1 }` | 200, `theme` only `{ palette, mode }`, no `evil` | as expected | pass |
| E5 | `GET /api/me`, then `GET /api/me/export` | `theme` `{ lavender, light }` in both | in both | pass |
| E6 | `PATCH` an invalid theme together with `locale: "en"` | 400, locale not saved | 400, locale still `ro` | pass |
| E7 | `PATCH` a theme without a token, with a bad token | 401 | 401 "Authentication required", 401 "Invalid or expired token" | pass |
| E8 | `PATCH {}` | 400 listing `theme` among the fields | "Give timeBudget, locale, digestTime, away, quietHours or theme" | pass |
| E9 | Settings, mode System (default, Teal): device light → dark → light (`prefers-color-scheme` emulation) | Teal light / Teal dark, no reload | as expected (see note) | pass |
| E10 | Pick Light, then each palette; Dark, then each palette | `v-theme--light`/`--dark` with each palette's primary (#2A6762, #4A6741, #5A4A8A; #7CCFC4, #A9CB9B, #C9BBF2) at once; one PATCH per pick with `{ theme: { palette, mode } }` | as expected, 8 PATCH bodies matching each pick | pass |
| E11 | Reload after picking Sage + Dark | Sage dark applied, Sage and Dark pressed | as expected | pass |
| E12 | Lavender + System, device light ↔ dark (×2); then Light with the device dark | follows the device; Light stays light | as expected | pass |
| E13 | PATCH answered 500 (Playwright route), pick Teal from Lavender | Lavender back (colour, `aria-pressed`, `v-btn--active`), alert "Preferințele tale nu au putut fi salvate. Serverul a avut o problemă. …" | as expected | pass |
| E14 | PATCH aborted (network), pick Dark | Light kept, alert with the network reason | as expected ("Serverul nu a putut fi contactat. …") | pass |
| E15 | Next pick (Sage) with the API back | saved, alert gone | as expected | pass |
| E16 | PATCH held open, then a second click | both toggles disabled, one PATCH only | all 6 buttons disabled, 1 PATCH | pass |
| E17 | EN, 360 px | English texts ("Appearance", "Colour palette", "Teal", "Sage", "Lavender", "Mode", "Light", "Dark", "Same as device"); groups labelled by the visible captions; buttons 44 px high; no horizontal scroll | as expected; widest row ends at 301 px | pass |
| E18 | Keyboard: Enter on Sage, Space on Dark | Sage dark applied | as expected | pass |
| E19 | Sign out from Sage dark | sign-in page Teal + System (light; dark after the device turns dark) | as expected | pass |
| E20 | Sign in as `demo-apartment-2`, whose theme was saved by curl (E4, another client) | Lavender light active after the profile loads; Lavender and Light pressed in Settings | as expected | pass |
| E21 | `/chores` in Sage dark at 1280 px (screenshot) | readable cards, chips and navigation in the palette | as expected | pass |

Note on E9 and E12: in the first runs the MCP browser window was in the background and Chromium delayed `prefers-color-scheme` change events, so System seemed to stick to one mode. With the tab brought to front, and in fresh tabs on the branch (`/chores`, `/rooms`, `/settings`, `/sign-in`) and on `main`'s sign-in page, the theme followed every change. Environment effect, not a defect.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops. R7 (roadmap status of `deploy`) is written and checked by task-doc-updates; the user agreed to pass with R7 left to that phase.
