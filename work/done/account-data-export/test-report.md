---
task: account-data-export
artifact: test-report
round: 1
tested_commit: 8e6a4a9
verdict: pass            # pass | fail
---

# Test report: account-data-export, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300
- Firebase emulators (Firestore 8080, Auth 9099, Storage 9199), project `demo-household-cleaning`, in memory (no import or export); demo data from `npm --prefix api run seed`; API from `node --env-file=.env src/server.js` with `api/.env` from the example (deleted afterwards)

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`) and test command: API 207 passed, 0 failed, 0 skipped; web 249 passed, 0 failed, 0 skipped (34 files). No build: the API has no build step and the web is untouched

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
| R1 | T1, T6, checks E1, E6, E10, E11, E14 | pass |
| R2 | T2, checks E2, E4, E5, E12, E13 | pass |
| R3 | T3, checks E3, E4 | pass |
| R4 | T4, check E7 | pass |
| R5 | T5, checks E8, E9 | pass |

## Exploratory checks

Requests to the running API with emulator ID tokens; demo users `demo-apartment-1` (owner), `demo-apartment-2` and `-3` (members), `demo-studio-1` (sole owner).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/me/export` as `demo-apartment-1` | 200, download headers, `exportedAt`, `profile`, `households` with role `owner` | 200; `Content-Disposition: attachment; filename=household-cleaning-export-2026-12-09.json`; `Cache-Control: no-store`; `application/json; charset=utf-8`; one entry `demo-apartment:owner` | pass |
| E2 | Same body against the seeded Firestore data | only the caller's chores and completions, all of them; no other member's uid or name | 12/12 own chores, 126/126 own completions; neither uid nor name of the other two members in the raw body | pass |
| E3 | Search the raw body | no `tokenHash`, `previous`, `applied`, `memberIds`, photo path, profile `createdAt` | none found | pass |
| E4 | Owner creates an invite (`POST .../invites`), then exports | invite listed as `{ id, createdBy, createdAt, expiresAt }`, no token or `householdId` | 201; 1 invite with those four keys; the plain token absent from the export | pass |
| E5 | Export as `demo-apartment-2` | 200, role `member`, no invites, only own completions | 200; `member`; 0 invites; 88 completions, all own | pass |
| E6 | No `Authorization`, `Bearer not-a-token`, `Basic abc` | 401, no download | 401 ×3, `{"error":"Authentication required"}`, no `Content-Disposition` | pass |
| E7 | New Auth user without a profile exports; then `PUT /api/me`, exports again | 404 `Profile not found`; then 200 with `households: []` | 404 `Profile not found`; PUT 201; 200 `[]` | pass |
| E8 | That profile's `householdIds` set to a missing household and `demo-studio` (not a member) | 200 without entries; `profile.householdIds` unchanged | 200, `households: []`, `householdIds` lists both | pass |
| E9 | `demo-apartment-3` removed from `members` and `memberIds`, profile left unchanged | the household is skipped | 200, no `demo-apartment` entry | pass |
| E10 | `PATCH /api/me` with `timeBudget`, `digestTime`, `away`, then export | the three appear in `profile` | all three present with the patched values | pass |
| E11 | Export as `demo-studio-1` (230 completions) | 200, role `owner` | 200; 13 chores, 230 completions; 70 445 bytes in one answer | pass |
| E12 | A and B each complete a chore (`POST .../completions`, 25 and 40 minutes), both export | each sees only their own month minutes | A `[{ 2026-12, 25 }]`, B `[{ 2026-12, 40 }]` | pass |
| E13 | A undoes the completion (`DELETE` its `Location`), exports | stored 0 kept for the month | 204; A `[{ 2026-12, 0 }]` | pass |
| E14 | `curl -OJ` with a `run token` token | file saved under the header's name | 200, saved `household-cleaning-export-2026-12-09.json` | pass |

The repository's manual checks (README) cover the web UI; none applies to this API-only route (UI in `account-data-ui`).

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
