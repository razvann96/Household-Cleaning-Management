---
task: rooms-chores-views
artifact: test-report
round: 1
tested_commit: efca826
verdict: pass
---

# Test report: rooms-chores-views, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro; Firestore and Auth emulators (firebase-tools 15.38.1, Temurin JDK 21.0.13), project `demo-household-cleaning`
- Browser checks: Playwright (Chromium) against the Vite dev server on 5173, proxying `/api` to the API on 3000; the API ran with `FIRESTORE_EMULATOR_HOST` and the web server with `VITE_DEMO_HOUSEHOLD_ID` set in the process environment (no `.env` files written)

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: built
- API (`npm --prefix api test`): 32 passed, 0 failed, 0 skipped
- Web (`npm --prefix web run test:unit -- --run`): 46 passed, 0 failed, 0 skipped (12 files); again with `VITE_DEMO_HOUSEHOLD_ID=some-household` set: 46 passed
- Lint (API and web): no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`households.test.js`, "every chore carries its due state…") | pass |
| T2 | yes (`config.spec.js`) | pass |
| T3 | yes (`stores/__tests__/rooms.spec.js`) | pass |
| T4 | yes (`stores/__tests__/chores.spec.js`) | pass |
| T5 | yes (`views/__tests__/RoomsView.spec.js`) | pass |
| T6 | yes (`views/__tests__/RoomView.spec.js`) | pass |
| T7 | yes (`components/__tests__/ChoreRow.spec.js`) | pass |
| T8 | yes (`i18n/__tests__/locales.spec.js`, existing) | pass |
| T9 | yes (`App.spec.js` adjusted; rest of `api/test/`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T2, E3 | pass |
| R3 | T3, E4 | pass |
| R4 | T4, E6 | pass |
| R5 | T5, E4, E5 | pass |
| R6 | T6, E6, E7 | pass |
| R7 | T5, T6, E9–E14 | pass |
| R8 | T7, T8, E6–E8 | pass |

## Exploratory checks

Temporary household `tst-house` (`Europe/Bucharest`): rooms Bucătărie (appliances `"fridge"`, `{ type: "oven", name: "Cuptor Bosch" }`, `"unknown-thing"`), Baie (none), Debara (type `storage-xyz`, no `appliances` field); chores due 5 days ago, today, in 3 days, in 10 days (never done), and one `fixed` chore never done and never due.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/households/tst-house/chores` | each chore has `due`: overdue, today, upcoming, upcoming, then `null` last | as expected, in due order | pass |
| E2 | same with `?roomId=bath`, `?due=overdue`, `?due=bad`, household `nope`, `a%2Fb` | filters keep working with `due`; 400; 404; 404 | 1 chore; 1 chore; 400 with `fields.due`; 404; 404 | pass |
| E3 | Web dev server with `VITE_DEMO_HOUSEHOLD_ID=tst-house` | pages load that household | rooms and chores of `tst-house` shown | pass |
| E4 | Open `/rooms` (RO, then EN) | 3 cards, name, translated type, appliance and chore counts, links to `/rooms/:id` | "Baie · Baie · niciun aparat · 1 treabă", "Bucătărie · 3 aparate · 4 treburi", "Debara · storage-xyz · niciun aparat · nicio treabă"; EN "Bathroom", "Kitchen", "no appliances · 1 chore"; `href` `/rooms/bath`, `/rooms/kitchen`, `/rooms/empty` | pass |
| E5 | Measure the card links | at least 44 px high (VUE-6) | 116 px each | pass |
| E6 | Click the Bucătărie card (RO) | appliances and 4 chore rows in due order, with badges and details | "Întârziată / Azi / În curând", "20 min · Efort 2/3 · La fiecare 30 de zile · Ultima dată: 30 oct. 2026"; the `fixed` chore "30 min · Efort 3/3 · Niciodată făcută", no badge, no recurrence text | pass |
| E7 | Switch to EN on the same room | English texts and dates | "Overdue / Today / Upcoming", "Every 30 days · Last done Oct 30, 2026", "Never done"; appliances "Fridge", "Cuptor Bosch", "unknown-thing" | pass |
| E8 | Open `/rooms/bath` and `/rooms/empty` | never-done chore with badge; empty sections | "Upcoming … Every 60 days · Never done"; "No appliances in this room." and "No chores in this room." | pass |
| E9 | `/rooms/x` by navigation and by direct load | not-found state with a link to `/rooms` | "Room not found / This room does not exist in your household. / Back to Rooms" (`href="/rooms"`) both ways | pass |
| E10 | Rooms request answered 500 with `{"error":"SECRET internal detail"}`, on `/rooms` and `/rooms/kitchen` | translated error, no API message | "The rooms could not be loaded. Try again later." on both; "SECRET" not shown | pass |
| E11 | Only the chores request answered 500, on `/rooms` | cards still shown, no chore counts | cards with appliance counts only | pass |
| E12 | Rooms request answered `[]` | empty state | "There are no rooms in this household yet." | pass |
| E13 | Requests delayed 3 s, on `/rooms` and `/rooms/kitchen` | loading state, no not-found title | "Loading…" with a progress indicator; heading "Rooms" | pass |
| E14 | API stopped (proxy answers 502), `/rooms`, `/rooms/kitchen`, then RO | translated error | EN error text, then "Camerele nu au putut fi încărcate. Încearcă din nou mai târziu." | pass |
| E15 | Navigation item Rooms on `/rooms/kitchen` | highlighted (plan, S3) | no link has `aria-current`; already recorded in `dev-log.md` as a known issue | known issue |

Console: only the failed requests caused by E10–E14 and one dev-only Vite "Outdated Optimize Dep" reload; no Vue warnings or errors.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The Rooms navigation item is not highlighted (no `aria-current`) on `/rooms/:roomId` (E15; from `dev-log.md`) | low |

## Decision

Pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
