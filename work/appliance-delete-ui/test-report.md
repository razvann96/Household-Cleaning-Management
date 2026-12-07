---
task: appliance-delete-ui
artifact: test-report
round: 1
tested_commit: f900f25
verdict: fail            # pass | fail
---

# Test report: appliance-delete-ui, round 1

## Environment

- Node.js 24.15.0, npm; Windows 11 Pro; JDK 21.0.13; Firestore and Auth emulators (project `demo-household-cleaning`, in memory, no import), `seed:catalog` and `seed` demo data; Chromium through Playwright, signed in as a `demo-apartment` member

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), build: built (existing chunk-size warning), lint (web): no problems
- API: 143 passed, 0 failed, 0 skipped
- Web: 108 passed, 1 failed, 0 skipped (same result in 6 runs: whole suite twice, the spec file alone 4 times); see failure F1

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`rooms.spec.js`) | pass |
| T2 | yes (`RoomView.spec.js`, "…with Rename and Delete…") | pass |
| T3 | yes, without the focus assertion (dev log, increment 5) | pass; focus checked in E2 |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E4 | pass |
| R2 | T2, E1 | pass |
| R3 | T3, E2, E3, E9 | pass |
| R4 | T3, E4 | pass |
| R5 | T4, E5 | pass |
| R6 | T5, E6, E7 | pass |
| R7 | T6, E8 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Kitchen page, click the fridge chip | menu Rename, Delete | Rename, Delete; both items 44 px high | pass |
| E2 | Delete on the fridge (2 chores) | dialog names the fridge and 2 chores, Cancel focused | "Delete Frigider?", "Its 2 chores will be deleted too.", "Delete appliance and 2 chores"; `document.activeElement` is Cancel | pass |
| E3 | Press Enter in that dialog | dialog closes, nothing deleted | closed, no DELETE request, chip still there | pass |
| E4 | Delete the fridge again and confirm, then open "Add appliance" | `?cascade=true`, chip and fridge chores gone, fridge offered | DELETE `.../appliances/fridge?cascade=true` 204; chip and both fridge chores gone without a reload; "Fridge" first in the type list | pass |
| E5 | Kettle with 0 shown chores (its chore deleted through the API before loading), open Delete, add a kettle chore through the API, confirm | 409, dialog shows 1 chore, nothing deleted; second confirm deletes | DELETE without cascade 409, chores GET 200, dialog "Delete appliance and 1 chore", chip kept; second confirm `?cascade=true` 204, chip and the new chore gone; API confirms | pass |
| E6 | Microwave dialog open, microwave deleted through the API, confirm (EN, then RO after reopening) | translated error, chips unchanged | 404; "The appliance could not be deleted. Try again later." / "Aparatul nu a putut fi șters. Încearcă din nou mai târziu."; 8 chips before and after; the error is cleared on reopen | pass |
| E7 | Oven delete with the request aborted (network failure) | translated error, chip and chore kept | error shown, oven chip and its chore still there | pass |
| E8 | Add a washing machine with the chores GET held 4 s | select keeps "Washing machine" | "Washing machine" in all 12 samples over 3.6 s; chip added after save | pass |
| E9 | 360 px wide: dishwasher Delete dialog | buttons fit, 44 px, Cancel focused, Escape cancels | buttons wrap on two lines, 44 px high, no horizontal scroll; Cancel focused; Escape closes, chip kept | pass |
| E10 | RO language: microwave dialog | Romanian texts | "Ștergi Cuptor cu microunde?", "Treaba lui va fi ștearsă și ea.", "Renunță", "Șterge aparatul și 1 treabă" | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| F1 | `SignInView.spec.js` "lands on the asked-for page after a successful sign-in" fails: `expected '/sign-in?redirect=/rooms' to be '/rooms'`. Not caused by this task (fails the same on `main`), but the suite must pass; the user chose to fix it in this task. Cause: `vi.waitFor` uses its default 1 s timeout, and the lazy Rooms page takes about 1.7–2.3 s to load here; with `{ timeout: 10000 }` (tried in a temporary `main` worktree, not committed) the test passes | `npm --prefix web run test:unit -- --run src/views/__tests__/SignInView.spec.js` after a clean install | major |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Fail: the web suite has one failing test (F1), outside the feature but required to pass (user decision). Back to task-development to make F1 pass; every acceptance criterion of this task passed.
