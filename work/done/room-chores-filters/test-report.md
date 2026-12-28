---
task: room-chores-filters
artifact: test-report
round: 1
tested_commit: f9f6249
verdict: pass
---

# Test report: room-chores-filters, round 1

## Environment

- Node 24.15.0, Windows 11, Firebase emulators (Firestore, Auth, Storage, in memory) with the API and Vite dev server; headless Chromium at 360 px, locale `ro-RO`

## Automated tests

- Clean install, build and `npm --prefix web run test:unit -- --run`: 532 passed, 0 failed, 0 skipped; lint reports nothing; build succeeds
- `git diff fee35a9 HEAD -- . ':!work'` is empty (no code changed after the review)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T1, T5, E1 | pass |
| R3 | T2, E5 | pass |
| R4 | T2, T3, E2, E3, E7 | pass |
| R5 | T3, E6 | pass |
| R6 | T4, E2, E4 | pass |
| R7 | T4 (delete focus not repeated by hand) | pass |
| R8 | locale parity tests, E2 (Romanian texts) | pass |

## Exploratory checks

Temporary Playwright script (deleted afterwards), new household from the Studio template, room Baia, two added chores.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open the Room page at 360 px | assignee select and due chips shown, no room select, no horizontal scroll | as expected | pass |
| E2 | Open `?sort=-minutes&room=zzz`, click the Overdue chip | URL gets `due=overdue`, empty state "Nicio treabă nu se potrivește filtrelor.", no history entry | as expected, history delta 0 | pass |
| E3 | Reload | filter and empty state return | URL unchanged, chip pressed, empty state visible | pass |
| E4 | Click Clear filters | all room chores, `sort` and `room` kept | `?sort=-minutes&room=zzz` | pass |
| E5 | Click the Today chip | only today's chores listed | the two added chores shown, URL `due=today` | pass |
| E6 | Open `?due=bogus&assignee=gone` | due filter off, select "Nu mai există", empty state | as expected | pass |
| E7 | Open `?room=zzz` | no filtering by room | both chores shown | pass |
| E8 | Touch targets | 44 px | chip 44 px high, select 48 px | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
