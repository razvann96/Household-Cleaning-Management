---
task: today-notice-household-check
artifact: test-report
round: 1
tested_commit: 7cece20
verdict: pass            # pass | fail
---

# Test report: today-notice-household-check, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog`; API and Vite dev server started by the Playwright config (no `.env` files); Playwright headless Chromium, `ro-RO`, Europe/Bucharest; new emulator accounts per run (Ana, Bianca)

## Automated tests

- Preconditions: review round 1 `approved` at `2f54b31`; `git diff 2f54b31 HEAD -- . ':!work'` prints nothing
- Clean install (`npm ci` in both parts) and test command: API 263 passed, 0 failed, 0 skipped; web 523 passed, 0 failed, 0 skipped (62 files)
- Lint: no problems (api, web); build: passes

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes ("shows no Undo error when the household changed during the request…") | pass |
| T2 | yes ("uploads to the household of the tap and says nothing when the household changed while the picker was open (R3)") | pass |
| T3 | yes ("shows no upload error when the household changed during the upload…") | pass |
| T4 | yes ("closes the open snackbar when the current household changes") | pass |
| T5 | yes (existing Undo error, empty-text Undo error, upload success and upload error tests) | pass |
| — | all other specs | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1; E3 | pass |
| R2 | T2, T3; E2, E4 | pass |
| R3 | T2; E2 | pass |
| R4 | T4; E1 | pass |
| R5 | T5; E5, E6 | pass |

## Exploratory checks

Run as a temporary Playwright script through the real UI, API and emulators (deleted afterwards). Ana owns Casa A, Bianca owns Casa B and joins Casa A by invite; both households have daily 1-minute chores due today. Bianca uses the UI; setup and removals go through the API with Ana's token. The photo is a 1×1 PNG given to the file chooser.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Bianca on Today of Casa A presses "Gata" on A1, then switches to Casa B while the snackbar is open | snackbar closes; Casa B's plan; no alert | snackbar closed (no active Undo button); B1 shown; no `plan-message` | pass |
| E2 | On Casa B: "Gata" on B1, Add photo; while the file chooser is open, switches to Casa A; then picks the image | PUT to Casa B's completion; no "Poza a fost adăugată." on Casa A | `PUT /households/<B>/…/photo 200`; Casa B's history shows B1 with a JPEG photo; no alert on Casa A | pass |
| E5 | On Casa A, no change: "Gata" on A2, Add photo, pick; then "Gata" on A3 and Undo | "Photo added" alert; A3 back in the plan | "Poza a fost adăugată."; A3 shown again, no alert | pass |
| E6 | On Casa A, no change: "Gata" on A3, Add photo, pick a file that is not an image | the photo error alert | "Fișierul nu a putut fi citit ca imagine." | pass |
| E3 | On Casa A: "Gata" on A4; Ana removes Bianca; Bianca taps Undo | exit to Today of Casa B; no Undo error | `DELETE …/completions/… 403`, `GET /me 200`, Casa B's plan loaded; URL `/`; removed notice shown; no `plan-message`, still none 3 s later | pass |
| E4 | Bianca rejoins Casa A; "Gata" on a new chore A5, Add photo; while the chooser is open Ana removes her; Bianca picks the image | exit to Casa B; no photo error | `PUT …/<A>/…/photo 403`, `GET /me 200`, Casa B's plan loaded; URL `/`; no `plan-message`, still none 3 s later | pass |
| E7 | Browser console during all checks | no app errors | only two "Failed to load resource: 403" lines, for the expected 403 answers (E3, E4); no page errors | pass |

The emulators ran in memory and stopped at the end of the run; the temporary script and `web/test-results/` were deleted; no listener on the test ports and no changed tracked file was left.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: every test passes and every acceptance criterion is met; continue with task-gitops.
