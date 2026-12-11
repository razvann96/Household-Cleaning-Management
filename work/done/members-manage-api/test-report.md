---
task: members-manage-api
artifact: test-report
round: 1
tested_commit: 76908b8
verdict: pass            # pass | fail
---

# Test report: members-manage-api, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firestore, Auth and Storage emulators (firebase-tools from `api/package-lock.json`, project `demo-household-cleaning`, in memory); no real Firebase project

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`) and test command: API 251 passed, 0 failed, 0 skipped; web 364 passed, 0 failed, 0 skipped (49 files). Build: none (API only).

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
| regression (`households-write.test.js` and all others) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E11 | pass |
| R2 | T2, E13 (owner leaves after transfer, also unlinks) | pass |
| R3 | T3, E4, E10 | pass |
| R4 | T4, E5, E12 | pass |
| R5 | T1, T2, T5, E11, E13 | pass |
| R6 | T1, E11 | pass |
| R7 | T5, E13 | pass |
| R8 | T6, E14, E15 | pass |
| R9 | T7, E9, E10 | pass |
| R10 | T8, E6, E8 | pass |

## Exploratory checks

Inside `firebase emulators:exec` (in memory): `run seed` demo households, tokens from `run token`, the API started with `node src/server.js`, HTTP requests with `fetch`. Members of `demo-apartment` in `memberIds` order: 1 (owner), 2, 3.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `DELETE .../members/demo-apartment-3` without a token; with a forged token | 401 | 401 `Authentication required`; 401 `Invalid or expired token` | pass |
| E2 | owner, `DELETE /api/households/no-such-house/members/...` | 404 | 404 `Household not found` | pass |
| E3 | `demo-studio-1` (not a member) removes member 3 | 403 | 403 `Not a member of this household` | pass |
| E4 | member 2 removes member 3 | 403, household unchanged | 403 `Only the household owner can do this`, unchanged | pass |
| E5 | owner removes `nobody`, `__proto__`, `constructor`, `a%2Fb`, `demo-studio-1` | 404, unchanged | 404 `Member not found` for each, unchanged | pass |
| E6 | owner PATCH `ownerId` 123, `""`, 129 characters, `null`, `demo-studio-1`, `__proto__`; PATCH `{}` | 400 with `fields.ownerId`, unchanged; `{}` 400 | as expected; `{}` gives 400 with the new message on all three fields | pass |
| E7 | member 2 PATCH `{ ownerId: "demo-apartment-2" }` | 403, unchanged | 403, unchanged | pass |
| E8 | owner PATCH `{ ownerId: <own uid> }` | 200, unchanged | 200, unchanged | pass |
| E9 | owner PATCH `{ name: "Renamed flat", ownerId: "demo-apartment-2" }` | 200; name and owner changed in body and stored doc; 2 owner, 1 member | as expected; body equals the stored household (only the key order of `members` differs) | pass |
| E10 | former owner 1 removes member 3; renames | 403 both | 403 both | pass |
| E11 | member 3 leaves | 204; not a member; their GET 403; profile without the household and `currentHouseholdId`; their chores in the pool; their completions kept | 204; GET 403; `householdIds` `[]`, no `currentHouseholdId`; 14 chores `assignee: null`; 50 completions before and after | pass |
| E12 | owner 2 removes member 3 again | 404 | 404 `Member not found` | pass |
| E13 | owner 2 leaves {1, 2} | 204; 1 owner; 2 unlinked | 204; `ownerId` 1, only member 1; 2's `householdIds` `[]` | pass |
| E14 | sole member 1 leaves `demo-apartment` | 409, unchanged | 409 `The only member cannot leave the household` | pass |
| E15 | sole member leaves `demo-studio` | 409 | 409 | pass |
| E16 | remaining owner's `GET .../plan/today` after the removals | 200 | 200 | pass |

The emulators ran in memory and stopped at the end of each run; no `emulator-data/`, no running process and no changed file was left.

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
