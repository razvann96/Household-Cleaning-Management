---
task: member-preferences-form
artifact: test-report
round: 1
tested_commit: 5868129
verdict: pass            # pass | fail
---

# Test report: member-preferences-form, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, OpenJDK 21.0.13, Windows 11 Pro; Firestore, Auth and Storage emulators (in memory, project `demo-household-cleaning`) with `run seed:catalog` and `run seed`; Playwright Chromium (MCP) against `npm --prefix web run dev` and `npm --prefix api run dev`, with `api/.env` and `web/.env.local` copied from the examples (deleted afterwards)

## Automated tests

- Clean install (`npm ci` in both parts): ok. Build: succeeds (only the chunk-size warning that `main` also has). Lint: no problems
- Test command: API 263 passed, 0 failed, 0 skipped (second run; the first hung in `test/seed-demo.test.js`, see Known issues); web 519 passed in 62 files, 0 failed, 0 skipped
- `git diff --stat main -- web/src/views/__tests__`: empty (no test edited)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 `SettingsView.spec.js` (preferences cases, unedited) | yes | pass |
| T2 all other specs | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | `wc -l`: `SettingsView.vue` 104 lines (component 194); `grep memberPreferences` on the view: no match; checks E1, E8 | pass |
| R2 | T1, T2; checks E1–E8 | pass |
| R3 | lint and build above | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `/settings` as `demo-apartment-1`; inspect `section[data-testid=preferences]` | heading "Timpul meu și mementourile", 7 rows Monday first, each "Disponibil" and 30, no time field; section `mb-6` holds the form directly (no wrapper) | as expected; section children `H2`, `FORM`, class `mb-6`; 7 rows of 30, no time input | pass |
| E2 | Monday 700, Salvează | "Introdu minute întregi, de la 0 la 600.", no request | message shown, 0 PATCH | pass |
| E3 | Monday back to 30, Sunday off, Salvează; reload | Sunday field 0 and disabled; one `PATCH /api/me` with all seven days, `sun: 0`; "Salvat."; kept after reload | body `{"timeBudget":{"sun":0,"mon":30,…,"sat":30}}`, "Salvat.", Sunday 0 disabled after reload | pass |
| E4 | Monday 45 unsaved, press EN | `PATCH /api/me {"locale":"en"}`; texts in English; Monday still 45 | as expected ("My time and reminders", "Save", 45) | pass |
| E5 | Save with `PATCH /api/me` forced to 500 | translated save error, edits kept | "Your preferences could not be saved. The server had a problem. Try again later.", Monday still 45 | pass |
| E6 | Reload with `GET /api/me` forced to 500, then allow it and press "Try again" | profile error with "Try again"; the form returns | "Your profile could not be loaded…" and "Try again" (the app-level profile error, as before); after Retry 7 rows | pass |
| E7 | Viewport 360, 600, 1280 px | rows stacked at 360 (minutes under name and switch), one line from 600; no horizontal scroll; field and switch 48 px | scoped `data-v-` attribute on `.day-row`, grid applied; stacked at 360, one line at 600 and 1280; no horizontal scroll; 48 px | pass |
| E8 | Compare the scoped CSS with `main:SettingsView.vue` (`diff -w`) | identical | identical | pass |

The section's own loading and error-with-Retry states (household store in `error`) are covered by T1; E6 reaches the page-level profile error, which wraps the whole view.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `api/test/seed-demo.test.js` hung again for over 10 minutes in the first API run (emulators up, output to a file); the rerun passed 263/263 in 26 s. Same pattern as KI-appliance-delete-ui-1, KI-history-infinite-scroll-1, KI-pwa-install-2, KI-e2e-smoke-1; not caused by this task (no API change) | minor (test reliability) |

## Decision

Pass: continue with task-gitops.
