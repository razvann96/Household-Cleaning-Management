---
task: history-infinite-scroll
artifact: test-report
round: 1
tested_commit: bb28f28
verdict: pass            # pass | fail
---

# Test report: history-infinite-scroll, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), Temurin JDK 21.0.13; Firestore emulator 1.22.0 and Auth emulator (project `demo-household-cleaning`, in memory, not `emulator-data/`), seeded with `seed:catalog` and `seed`; Chromium through Playwright; `api/.env` and `web/.env.local` from the examples (deleted after testing)

## Automated tests

- Clean install (`npm ci` in both parts), build: built (the existing chunk size warning only); lint: no problems
- Test command: API 155 passed, 0 failed, 0 skipped; web 222 passed, 0 failed, 0 skipped (28 files)
- The first API run hung in `seed-demo.test.js` (a file this task does not change) for more than 10 minutes while other heavy processes ran on the machine; it was stopped, and the rerun passed in 19 s (see Known issues)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes (two tests: deleted room; two filters) | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes (4 tests in `history.spec.js`) | pass |
| T9 | yes (3 tests in `HistoryView.spec.js`) | pass |
| T10 | yes (3 tests in `HistoryView.spec.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T2, E2 | pass |
| R3 | T3, E3, E4, E5, E6, E10 | pass |
| R4 | T4, E6 | pass |
| R5 | T5, E7 | pass |
| R6 | T6, E8, E9 | pass |
| R7 | T7 | pass |
| R8 | T8, T9, E11, E15 | pass |
| R9 | T9, E12 | pass |
| R10 | moved to `history-filters-ui` (plan split, user's choice 2026-12-08) | not in this task |
| R11 | moved to `history-filters-ui` (plan split, user's choice 2026-12-08) | not in this task |
| R12 | T8, T10, E13, E14 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET .../demo-apartment/completions` as a member | 20 records, newest first, fields `id, chore, room, by, status, doneAt, minutes`, a `next` | 20, newest first, exactly those fields, an 80-character `next` | pass |
| E2 | Script follows `next` with `limit=50` to the end | every completion once, in order, last `next: null` | 7 pages, 310 records, 310 unique, sorted by `doneAt` desc then ID desc | pass |
| E3 | `?roomId=kitchen&limit=50` | only kitchen records | 50, all `kitchen`, a `next` | pass |
| E4 | `?uid=demo-apartment-1&limit=50` | only that member | 50, all `demo-apartment-1` | pass |
| E5 | `?choreId=hallway--hallway-vacuum` | only that chore | 9, all that chore | pass |
| E6 | `roomId`+`uid`; `limit` 0, 51, abc; `after` with `!`, valid cursor + one character; `roomId=a%2Fb`; repeated `roomId` | 400 `Invalid query` naming the field | 400 with `fields.filter`, `limit`, `after`, `roomId` as expected | pass |
| E7 | No token, a forged token, a member of another household, unknown household | 401, 401, 403, 404 | 401, 401, 403, 404 | pass |
| E8 | GET one completion; unknown day `--2020-01-01`; malformed ID `bad` | 200 the record; 404; 404 | 200; 404 `Completion not found` (twice) | pass |
| E9 | POST a completion, GET its `Location` | 200 with the POST's record | 200, same record | pass |
| E10 | DELETE that chore, then `?choreId=` and the `Location` again | history kept (D61) | 204; the filter returns the completion; GET still 200 | pass |
| E11 | Open `/history` as `demo-apartment-1` (RO) | day headers, 20 rows with title, room · who · status · minutes · time in Bucharest | headers "mar., 8 dec." …, 20 rows; 16:46Z shows 18:46; "făcută parțial" with 3 min | pass |
| E12 | Scroll to the end, then scroll more | one request per page, end text, nothing more | 15 `?after=` requests, 311 rows (310 seed + E9), "Acesta este tot istoricul.", 0 requests after the end | pass |
| E13 | Abort `?after=` requests, scroll; then allow and tap "Încearcă din nou" | rows stay, error with reason; Retry loads that page once | 20 rows kept, "Următoarele treburi nu au putut fi încărcate. Serverul nu a putut fi contactat…"; 1 request, 40 rows | pass |
| E14 | First `/completions` answers 500, then Retry | error with reason and Retry; then the list | "Istoricul nu a putut fi încărcat. Serverul a avut o problemă…"; Retry shows 20 rows | pass |
| E15 | Switch to EN on History | texts in English | "History", "Tue, Dec 8", "done", "3:04 PM" (chore and room names stay the stored Romanian copies) | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `api/test/seed-demo.test.js` hung once for more than 10 minutes under heavy machine load and passed on rerun; not caused by this task, cause not found | low |

## Decision

Pass: continue with task-gitops.
