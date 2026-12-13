---
task: romanian-plurals
artifact: test-report
round: 1
tested_commit: faf0f09
verdict: pass            # pass | fail
---

# Test report: romanian-plurals, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro, OpenJDK 21.0.13; Firebase emulators (firebase-tools 15.38.1: Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, seeded with `seed:catalog` and `seed`; API and Vite dev server started with explicit environment (no `.env` files); Chromium through Playwright MCP

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`) and build: succeeded
- Test command: API 257 passed, 0 failed, 0 skipped; web 445 passed (58 files), 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`index.spec.js`, "Romanian plurals", 8 `it.each` cases) | pass |
| T2 | yes (`index.spec.js`, "shows the zero form of a 4-form message…") | pass |
| T3 | yes (`index.spec.js`, "keeps the English plural texts") | pass |
| T4 | yes (`RoomsView.spec.js`, "writes 20 appliances, chores and overdue chores with \"de\" in Romanian") | pass |
| Existing specs | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2, E1, E2 | pass |
| R3 | T1, T4, E1, E2, E3, E4, E6 | pass |
| R4 | T2, T4, E1, E2 | pass |
| R5 | T3, E1, E5 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Temporary Vitest script: `createAppI18n("ro"/"en").global.t` for all 8 changed keys and 0, 1, 2, 19, 20, 101, 120 | ro: zero form for 0 (4-form keys), one / few / few / other / few / other, "de" only for 20 and 120; en: today's texts | as expected for every key, e.g. "niciun aparat", "1 aparat", "19 aparate", "20 de aparate", "101 aparate", "120 de aparate"; "Cele 20 de treburi ale ei…"; en "no appliances", "20 appliances"; English locale files unchanged against `main` | pass |
| E2 | Added 20 overdue chores to the seeded Balcony (Admin SDK on the emulator); `/rooms` in Romanian | "22 de treburi", "21 de întârziate"; small counts unchanged | Balcony "niciun aparat · 22 de treburi", "21 de întârziate"; Bathroom "1 aparat · 8 treburi", "2 întârziate"; Bedroom "1 întârziată"; Kitchen "9 aparate · 17 treburi" | pass |
| E3 | `/rooms/balcony` → "Șterge" (then "Renunță") | "Cele 22 de treburi ale ei vor fi șterse și ele.", "Șterge camera și 22 de treburi" | as expected; nothing deleted | pass |
| E4 | `/rooms/kitchen`, Fridge chip → "Șterge" (then "Renunță") | few form without "de" | "Cele 2 treburi ale lui vor fi șterse și ele.", "Șterge aparatul și 2 treburi" | pass |
| E5 | `/rooms`, press EN | English texts as before | "no appliances · 22 chores", "21 overdue", "1 appliance · 8 chores" | pass |
| E6 | `/onboarding` in Romanian | "4 camere", "7 camere", "11 camere" | as expected | pass |

Invalid input and credentials do not apply: the change has no input or API surface. Temporary data lived only in the in-memory emulators, which were stopped; the temporary spec and browser snapshots were deleted.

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
