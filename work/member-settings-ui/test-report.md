---
task: member-settings-ui
artifact: test-report
round: 2
tested_commit: 443fab3
verdict: pass
---

# Test report: member-settings-ui, round 2

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firebase emulators (Firestore 8080, Auth 9099) for `demo-household-cleaning`, started in memory (no import or export of `emulator-data/`); seeded with `run seed:catalog` and `run seed`
- API on 3000 and web dev server on 5173, with `api/.env` and `web/.env.local` copied from the examples for the session and deleted afterwards
- Browser: Playwright Chromium, 360 px and 1280 px wide; signed in as `demo-apartment-1@example.com` through the Auth emulator

## Automated tests

- Clean install (`npm ci` in both parts), build (built; the existing chunk-size warning only), lint (no problems)
- API: 147 passed, 0 failed, 0 skipped; web: 188 passed, 0 failed, 0 skipped (25 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes | pass |
| T13 | yes | pass |
| T14 | yes | pass |
| T15 | yes | pass |
| T16 | yes | pass |
| Manual 1 (Sunday off, 07:30, reload) | yes | pass (round 1: E12, E13; round 2: E21) |
| Manual 2 (EN, sign out, RO, same user signs in) | yes | pass (round 1: E15) |
| Manual 3 (360 px: rows fit) | yes | pass (E20, E22) |
| Manual 3 (360 px: 44 px targets, VUE-6) | yes | pass (E20, E22) |

## Acceptance criteria

The only code change since round 1 is `539691f` (`density="comfortable"` on the budget switches and minutes fields in `SettingsView.vue`); the API is unchanged. Round 1's exploratory checks E1–E19 stand for the unchanged behaviour; E20–E23 recheck the changed rows.

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T5, E1, E2, E3 | pass |
| R2 | T2, E4, E5 | pass |
| R3 | T3, E6, E7 | pass |
| R4 | T6, T8, E11, E20 | pass |
| R5 | T6, T7, T8, E12, E13, E21 | pass |
| R6 | T6, T8, E11, E12 | pass |
| R7 | T7, T9, E12, E16, E21 | pass |
| R8 | T12, T16, E15 | pass |
| R9 | T13, E14, E16, E22 | pass |
| R10 | T4, T14, E9, E10 | pass |
| R11 | T10, E17 | pass |

## Exploratory checks

E1–E19: see round 1 (commit `fb63a7c`); all passed except E19, which E20 and E22 replace.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E20 | 360 px, RO, Settings of a profile without budget: measure the targets and the width | switches and minutes fields ≥ 44 px (VUE-6); no horizontal scroll | 7 rows Monday first at 30; switches (`.v-selection-control`) 48 px; minutes fields (`.v-field`) 48 px; digest time 56 px; Save 44 px; rows end at 329 px, `scrollWidth` = `clientWidth` (345) | pass |
| E21 | 360 px: tap Sunday's switch off, Monday 45, Save; reload | "Saved."; after reload Monday 45, Sunday 0 disabled and off | "Salvat."; after reload Monday 45, Tuesday–Saturday 30, Sunday 0 disabled, switch off | pass |
| E22 | 360 px: choose EN in the switcher; measure again | English UI, same heights, no overflow | `<html lang="en">`, "My time and reminders"; switches 48 px, fields 48 px, digest 56 px, Save 44 px; rows end at 329 px, no overflow | pass |
| E23 | 1280 px wide, EN | same heights, no overflow | switches 48 px, fields 48 px, digest 56 px; no overflow | pass |

The first page load after the clean install logged 504 "Outdated Optimize Dep" for some Vite dependency chunks and reloaded itself; this is the Vite dev server re-optimizing dependencies once, not app behaviour.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

Round 1's X1 (40 px targets) is fixed by `539691f`: E20, E22.

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: every test passes and every acceptance criterion is met; X1 is fixed. Continue with task-gitops.
