---
task: chores-fixed-rule-form
artifact: test-report
round: 1
tested_commit: df201cf
verdict: pass            # pass | fail
---

# Test report: chores-fixed-rule-form, round 1

## Environment

- Node 24.15.0, Windows 11 Pro; Firebase emulators (firebase-tools 15.38.1, OpenJDK 21.0.13) for `demo-household-cleaning`, in memory, with `seed:catalog` and `seed`; API and Vite dev server started with the explicit environment of `web/playwright.config.js`; Chromium through the Playwright MCP browser, signed in as a `demo-apartment` member

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: built; lint: no problems
- Test command: API 257 passed, 0 failed, 0 skipped; web 468 passed, 0 failed, 0 skipped (61 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`fixedRule.spec.js`, two tests) | pass |
| T2 | yes (`fixedRule.spec.js`) | pass |
| T3 | yes (`choreForm.spec.js`) | pass |
| T4 | yes (`choreForm.spec.js`) | pass |
| T5 | yes (`choreForm.spec.js`) | pass |
| T6 | yes (`choreForm.spec.js`, replaces the test at line 100) | pass |
| T7 | yes (`choreForm.spec.js`) | pass |
| T8 | yes (`RoomView.spec.js`) | pass |
| T9 | yes (`RoomView.spec.js`) | pass |
| T10 | yes (`RoomView.spec.js`) | pass |
| T11 | yes (`RoomView.spec.js`) | pass |
| T12 | yes (`ChoreRow.spec.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T3, T9, checks E1, E6 | pass |
| R2 | T1, T5, T9, check E3 | pass |
| R3 | T1, T5, T10, check E4 | pass |
| R4 | T10, check E5 | pass |
| R5 | T4, T9, check E2 | pass |
| R6 | T3, T6, T11, checks E6, E7 | pass |
| R7 | T3, T6, T8, check E8 | pass |
| R8 | T2, T12, checks E3, E4, E10 | pass |
| R9 | T7, T11, check E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | 360 px, Romanian, Bathroom → Add chore → "În zile fixe" (today Mon 2026-12-14) | days field hides; Weekly with today's weekday; toggles wrap, 44 px, no sideways scroll | days field hidden; "Săptămânal" with "lun." on; Repeat and weekday buttons wrap to two rows, all 44 px high, weekday buttons 47–64 px wide; page width 360 | pass |
| E2 | Untick "lun.", Save | no request, weekday error | no POST; "Alege cel puțin o zi a săptămânii." | pass |
| E3 | Tick joi and lun., interval 2, Save | POST rule `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH`; row text | that body, 201; row "La 2 săptămâni: luni și joi" | pass |
| E4 | New chore, Monthly, "Ultima zi", Save | POST `FREQ=MONTHLY;BYMONTHDAY=-1`; row text | that body, 201; row "Lunar, în ultima zi" | pass |
| E5 | Edit the monthly chore: day 15, 30, 28, 31, 1, 29 | hint only for 29–31 | dialog opens on Monthly / "Ultima zi"; hint "Lunile fără ziua N sunt sărite." for 29, 30, 31; none for 1, 15, 28 and the last day | pass |
| E6 | Edit the weekly chore, change only the title | fields filled; PATCH without `recurrence` | Weekly, lun. + joi, interval 2; PATCH `{"title":…}` 200 | pass |
| E7 | Edit it again, add vin.; title-only edit of a seeded chore "Săptămânal: joi" (twice, renamed back) | PATCH with the new rule; seeded edit sends only the title | PATCH `{"recurrence":{"type":"fixed","rule":"FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH,FR"}}` 200, row "…luni, joi și vineri"; seeded edits sent `{"title":…}` only | pass |
| E8 | Chores GET rewritten (`page.route`) to serve `FREQ=MONTHLY;BYDAY=FR,1FR` for the test chore; row, then edit title | row "În zile fixe"; read-only paragraph, no toggle; PATCH title only | row "În zile fixe"; "Repetare: În zile fixe", no Repeat toggle or weekday buttons; PATCH `{"title":…}` 200 | pass |
| E9 | PATCH answered 400 `{ error, fields: { recurrence } }` (`page.route`) after adding dum. | message under the fixed fields, no general message, no API text | "Aceste zile nu pot fi programate. Alege alte zile." in `chore-fixed-error`; no general message; the API text not shown | pass |
| E10 | EN: Bathroom rows and the fixed fields | English text | "Every 2 weeks on Monday, Thursday, and Friday", "Every week on Thursday", "Monthly on the last day"; Weekly / Monthly, Mon…Sun, "Every how many weeks"; All chores in Romanian showed "Săptămânal: luni", "Lunar, în ziua 14" for seeded rules | pass |
| E11 | Calendar, December 2026 | weekly chore (Mon, Thu, Fri every 2 weeks from 14 Dec) and monthly last-day chore on the right days | weekly on 14, 17, 18, 28, 31 Dec and 1 Jan; monthly on 31 Dec | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None. Observed, not a defect: the weekday error stays until the next Save even after a weekday is ticked; the title field behaves the same, so this is the form's existing pattern | |

## Decision

pass: continue with task-gitops.
