---
task: chores-fixed-rule-yearly
artifact: test-report
round: 1
tested_commit: eb5564c
verdict: pass            # pass | fail
---

# Test report: chores-fixed-rule-yearly, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13
- Firebase emulators (Firestore, Auth, Storage) in memory for project `demo-household-cleaning`, catalog and demo data seeded; API on 3000 and Vite dev server on 5173 with the Playwright config's environment; Chromium through the Playwright browser tool

## Automated tests

- Clean install (`npm ci` in both parts), build (succeeds), lint (no problems)
- Test command: API 257 passed, 0 failed, 0 skipped; web 478 passed, 0 failed, 0 skipped (61 files)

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

Also run again, as the plan asks: `ChoreRow.spec.js`, `locales.spec.js` (part of the web suite, pass).

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T6, E1, E9 | pass |
| R2 | T1, T6, E3, E4 | pass |
| R3 | T4, T7, E2 | pass |
| R4 | T7, E2 | pass |
| R5 | T4, T6, E1, E12 | pass |
| R6 | T1, T8, E5, E6, E7 | pass |
| R7 | T2, E8 | pass |
| R8 | T3, E4, E6, E9 | pass |
| R9 | T9, E10 | pass |

## Exploratory checks

Signed in as a demo member of `demo-apartment`, room Baie (bathroom), today 2026-12-17.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Add chore → În zile fixe → Anual | month, day and interval selects; weekly and monthly fields hidden; defaults from today | decembrie, 17, 1; `chore-week-interval`, `chore-weekday-MO`, `chore-month-day` absent | pass |
| E2 | Open the selects: December, April, February; 31 ianuarie then februarie; then martie | 12 months; days 1–31, 1–30, 1–28; day 31 → 28; 28 kept in March; interval 1, 2 | as expected (no 29–31 in February); day 28 kept after March | pass |
| E3 | martie, 15, la 2 ani, Salvează | POST `FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15` | 201, that rule | pass |
| E4 | Yearly every 1 year (June 17), Salvează | rule without `INTERVAL`; row text | 201 `FREQ=YEARLY;BYMONTH=6;BYMONTHDAY=17`; row "Anual, pe 17 iunie" | pass |
| E5 | Edit the E3 chore, change only the title | Anual active, martie, 15, 2; PATCH without `recurrence` | as expected; PATCH `{ "title": … }`, 200 | pass |
| E6 | Edit it again: mai, la 1 an | PATCH with the canonical rule | stored `FREQ=YEARLY;BYMONTH=5;BYMONTHDAY=15`; row "Anual, pe 15 mai" | pass |
| E7 | POST via curl `FREQ=YEARLY;BYMONTHDAY=15;BYMONTH=3;INTERVAL=2` (non-canonical order); edit only the title in the UI | martie, 15, 2 shown; PATCH title only, stored rule unchanged | as expected; row "La 2 ani, pe 15 martie" | pass |
| E8 | POST via curl `BYMONTH=2;BYMONTHDAY=29`, `INTERVAL=3;BYMONTH=3;BYMONTHDAY=1`, `BYMONTH=3;BYDAY=-1SU`; open each in the edit dialog; edit the first one's title | "Repetare: În zile fixe", no toggle or yearly fields; row "În zile fixe"; rule kept after the title edit | as expected for all three; stored rule still `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29` | pass |
| E9 | Switch to EN; read rows and the Yearly fields | English rows and labels | "Every year on May 15", "Every year on June 17", "Every 2 years on March 15", "Every 2 years on March 28", locked "On fixed days"; Yearly, Month (December), Day, Every how many years | pass |
| E10 | Add a yearly chore with the POST intercepted to answer 400 `{ fields: { recurrence } }` | message under the yearly fields, dialog stays open | "Aceste zile nu pot fi programate. Alege alte zile." after the interval select; dialog open | pass |
| E11 | 360 × 780 viewport, fixed-mode toggle in RO and EN (manual check from the plan, VUE-6) | fits or wraps without overflow, 44 px | RO toggle 33–280 px, EN 33–267 px, inside the dialog 17–329 px, 44 px high; no horizontal overflow of the card or page | pass |
| E12 | Browser clock set to 2028-02-29, Add chore → Anual | 28 February every year | februarie, 28, 1 | pass |
| E13 | POST a yearly chore with no token (curl) | 401 | 401 `{ "error": "Authentication required" }` | pass |

The real API 400 for a yearly rule cannot be produced from the form (every rule it builds has a day within the 731-day search), so E10 used an intercepted response; T9 covers the same path.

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
