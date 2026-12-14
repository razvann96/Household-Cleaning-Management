---
task: chores-fixed-rule-more
artifact: test-report
round: 1
tested_commit: da937ad
verdict: pass            # pass | fail
---

# Test report: chores-fixed-rule-more, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13
- Firebase emulators (Firestore, Auth, Storage) in memory for project `demo-household-cleaning`, catalog and demo data seeded; API on 3000 and Vite dev server on 5173 with the Playwright config's environment; Chromium through the Playwright browser tool

## Automated tests

- Clean install (`npm ci` in both parts), build (succeeds), lint (no problems)
- Test command: API 257 passed, 0 failed, 0 skipped; web 473 passed, 0 failed, 0 skipped (61 files)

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

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T6, E1 | pass |
| R2 | T1, T6, E2, E5 | pass |
| R3 | T1, T5, T6, E2, E3 | pass |
| R4 | T4, T6, E1 | pass |
| R5 | T1, T8, E4, E5, E6 | pass |
| R6 | T2, E7 | pass |
| R7 | T3, E8 | pass |
| R8 | T5, T7, E9, E10 | pass |

## Exploratory checks

Signed in as a demo member of `demo-apartment`, room Bucătărie (kitchen), today 2026-12-14 (Monday).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Add chore → În zile fixe → Lunar → Într-o zi a săptămânii | ordinal and weekday selects shown, day select hidden; defaults 2nd Monday | "A câta: a doua", "Ziua săptămânii: luni", interval 1; `chore-month-day` absent | pass |
| E2 | Same dialog: ultima, vineri, la 3 luni, Salvează | POST rule `FREQ=MONTHLY;INTERVAL=3;BYDAY=-1FR`, row text | 201, that rule; row "La 3 luni, în ultima vineri" | pass |
| E3 | Add chore: Lunar, În ziua N, day 1, la 3 luni | POST `FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1` | 201, that rule, `since` 2027-01-01 | pass |
| E4 | Edit the E2 chore, change only the title | fields filled (ultima, vineri, 3); PATCH without `recurrence` | fields as expected; PATCH `{ "title": … }`, 200 | pass |
| E5 | Edit it again, ordinal → a doua | PATCH `recurrence` with the canonical rule | PATCH `FREQ=MONTHLY;INTERVAL=3;BYDAY=2FR`, 200; row "La 3 luni, în a doua vineri" | pass |
| E6 | POST via curl `FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3` (non-canonical order); edit the title in the UI | a doua, marți, 3 shown; PATCH title only | as expected; PATCH `{ "title": … }` | pass |
| E7 | POST via curl `BYDAY=FR,1FR`, `FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=14`, `BYDAY=5FR`; open each in the edit dialog | read-only "Repetare: În zile fixe", no rule fields; row "În zile fixe" | as expected for all three | pass |
| E8 | Read the rows in RO and EN | R7 texts | "La 3 luni, în a doua marți" / "Every 3 months on the second Tuesday"; "Every 3 months on day 1"; "Every 3 months on the second Friday"; locked rules "On fixed days" | pass |
| E9 | Add an nth-weekday chore with the POST intercepted to answer 400 `{ fields: { recurrence } }` | message under the monthly fields, dialog stays open | "Aceste zile nu pot fi programate. Alege alte zile." after the interval select; dialog open | pass |
| E10 | Lunar, În ziua N, day 30 | day 29–31 hint | "Lunile fără ziua 30 sunt sărite." | pass |
| E11 | 360 × 780 viewport, kind toggle in RO and EN (manual check from the plan, VUE-6) | fits or wraps without overflow, 44 px | toggle 33–287 px (RO) and 33–285 px (EN) inside the dialog 17–329 px, 44 px high, no horizontal overflow of the card or page | pass |
| E12 | POST a nth-weekday chore with no token (curl) | 401 | 401 `{ "error": "Authentication required" }` | pass |

The real API 400 for an nth-weekday rule could not be produced from the form (every rule the form builds has a day within 730 days), so E9 used an intercepted response; T7 covers the same path.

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
