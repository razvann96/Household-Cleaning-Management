---
task: vacation-mode-ui
artifact: test-report
round: 1
tested_commit: 8fba4fd
verdict: pass            # pass | fail
---

# Test report: vacation-mode-ui, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro; OpenJDK 21.0.13.1; Firestore, Auth and Storage emulators in memory (project `demo-household-cleaning`, no import or export) with `run seed:catalog` and `run seed`; API and web dev servers (`start`) with `api/.env` and `web/.env.local` from the examples (deleted afterwards); Chromium through Playwright, signed in as `demo-apartment-1` (household zone Europe/Bucharest); today 2026-12-10

## Automated tests

- Clean install (`install`) then `test`: API 234 passed, 0 failed, 0 skipped; web 309 passed, 0 failed, 0 skipped (43 files)
- `build`: built (the "chunks larger than 500 kB" warning already exists on `main`); `lint`: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`awayPeriod.spec.js`: round trip, `checkRange`, first and last day) | pass |
| T2 | yes (`awayPeriod.spec.js`: I'm back) | pass |
| T3 | yes (`awayPeriod.spec.js`: return spread) | pass |
| T4 | yes (`household.spec.js`: keeps and drops `away`) | pass |
| T5 | yes (`AwayPeriodSettings.spec.js`) | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes (`TodayView.spec.js`, "an away day") | pass |
| T12 | yes | pass |
| T13 | yes | pass |
| T14 | yes (`vuetify.spec.js`, "Vuetify locale") | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4, T5, checks E1, E2, E7 | pass |
| R2 | T6, checks E2, E3 | pass |
| R3 | T7, checks E4, E13 | pass |
| R4 | T8, check E7 | pass |
| R5 | T3, T9, checks E6, E10 | pass |
| R6 | T11, checks E9, E11 | pass |
| R7 | T2, T12, checks E9, E11 | pass |
| R8 | T10, T13, check E12 | pass |
| R9 | T14, checks E1, E8, E15 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Settings, RO, no period; open the picker | "No away period"; Romanian picker | "Nicio perioadă de absență."; placeholder `zz.ll.aaaa - zz.ll.aaaa`; "dec. 2026", `L M M J V S D` (Monday first) | pass |
| E2 | Click 8 then 12 Dec in the picker, Save | one PATCH with day keys, period, "Salvat." | field `08.12.2026 - 12.12.2026`, 8–12 highlighted; one `PATCH /api/me {"away":{"from":"2026-12-08","to":"2026-12-12"}}`; "mar., 8 dec. – sâm., 12 dec. · În curs", "Salvat." | pass |
| E3 | Reload Settings, open the picker | saved period in the field and highlighted | field `08.12.2026 - 12.12.2026`, 8–12 highlighted | pass |
| E4 | Type ranges into the field, Enter: 91 days, 90 days, one day (20.12), ended (1–5 Dec), start past 365 days | 91, ended and too far refused without a request; 90 and one day saved | 91: "O absență durează cel mult 90 de zile.", no request; 90 days: PATCH 2027-01-01…2027-03-31, "Urmează"; one day: PATCH 2026-12-20…2026-12-20; ended: "Perioada nu se poate încheia înainte de ieri.", no request; too far: "Perioada trebuie să înceapă în cel mult un an.", no request. Enter submits the form (one PATCH per Enter) | pass |
| E5 | One-day period by clicks: click 20, then 20 again; separately, click 20 once and Save (EN) | plan risk 1 | one click: the field reads `12/20/2026 - 12/20/2026`, but Save shows "Pick the first and the last day." with no request; the second click empties the field. Typing works (E4) | pass (known limitation) |
| E6 | Save 5–9 Dec (`to` = yesterday), reload | hint shown; not for a future period (20 Dec) | "Încheiată" and the spread hint, also after a reload; no hint for 20 Dec ("Urmează") | pass |
| E7 | Clear the period | one PATCH `away: null`, "No away period", field empty | `PATCH {"away":null}`, "Nicio perioadă de absență.", field empty, Clear gone | pass |
| E8 | Switch to EN, open the picker; 360 px dark EN and 360 px light RO with the picker open | English texts; no horizontal scroll; 44 px targets | "Dec 2026", `S M T W T F S` (Sunday first), `mm/dd/yyyy`; at 360 px `scrollWidth` 345, menu at 12–340 px, Save 44 px, field 56 px (Save measured, Clear not); dark EN viewed in a screenshot, light RO checked by scroll width and header text only | pass |
| E9 | Period 7–12 Dec (curl), Today in RO, "M-am întors" | away message with `to`, no rows; PATCH `to` = yesterday, plan reloaded | "Ești în absență până sâm., 12 dec.; treburile tale trec la ceilalți ca treburi comune." and the button, no chore rows; `PATCH {"away":{"from":"2026-12-07","to":"2026-12-09"}}`, then `GET .../plan/today` and the plan with rows | pass |
| E10 | Settings after E9 | shortened period and spread hint | "lun., 7 dec. – mie., 9 dec. · Încheiată" with the hint | pass |
| E11 | Period 10–15 Dec (starts today), Today in EN, "I'm back" | `away: null`, plan reloaded | "You are away until Tue, Dec 15; …" and "I'm back"; `PATCH {"away":null}`, plan with rows | pass |
| E12 | `PATCH /api/me` routed to a 500 after 1.5 s: "I'm back" clicked twice; Save clicked, then Enter | one request each; error with the reason; state kept | Today: 1 PATCH, "The away period could not be ended. The server had a problem. Try again later.", away state stays; Settings: 1 PATCH, "The away period could not be saved. …", period and typed range kept | pass |
| E13 | `PATCH /api/me` routed to a 400 with `fields.away` (API text) | translated error under the field, API text hidden | "These days are not accepted. Pick them again." under the field; API text not shown | pass |
| E14 | After a successful save, Save a refused range (E4 "ended", E5) | only the field error | the field error shows next to the earlier "Salvat." / "Saved." | known issue |
| E15 | Other Vuetify built-in texts after the locale change | translated, no raw keys | no `$vuetify.` keys on Settings and History's first page; picker aria-label "Anul precedent". Selects' "No data" and the infinite-scroll end text: not checked | partly checked |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Away section (`AwayPeriodSettings.vue`, `save()`): after a successful save or clear, a range refused by the web shows its field error next to the stale "Saved." (`saved` is not reset before `checkRange`). Repro: save a period, then type a 91-day range and press Save. In this task's component; kept as a known issue by the user's choice | minor |
| One-day away period cannot be picked by clicks: after one click the field reads `D - D` but Save answers "Pick the first and the last day."; a second click empties the range. Typing `D - D` works (plan risk 1) | minor |

## Decision

Pass: every test passes and every acceptance criterion R1–R9 is met. Continue with task-gitops.
