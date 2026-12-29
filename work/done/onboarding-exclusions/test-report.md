---
task: onboarding-exclusions
artifact: test-report
round: 1
tested_commit: 6909e45
verdict: pass
---

# Test report: onboarding-exclusions, round 1

## Environment

- Node v24.15.0, Windows 11, Firestore, Auth and Storage emulators (`firebase emulators:exec`, project `demo-household-cleaning`); the API started with `node src/server.js` on port 3111 for the exploratory checks

## Automated tests

- Clean install (`npm --prefix api ci`) and `npm --prefix api test`: 270 passed, 0 failed, 0 skipped (one run; the flakiness in review F1 did not appear)
- `npm --prefix api run lint`: no problems; no code changed since the reviewed commit (`git diff 9a06394 HEAD -- . ':!work'` is empty); no web change, no build

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`catalog-build.test.js`) | pass |
| T2 | yes (`households-write.test.js`) | pass |
| T3 | yes (`households-write.test.js`) | pass |
| T4 | yes (`households-write.test.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T2, E1 | pass |
| R2 | T1, E2 | pass |
| R3 | T1, E3 | pass |
| R4 | T1, E4a, E4b | pass |
| R5 | T1, T2, E1, E3, E5 | pass |
| R6 | T3, E6, E8 | pass |
| R7 | T4, E0 | pass |

## Exploratory checks

Real HTTP requests to the running API with an emulator ID token (temporary data in the emulator, discarded on exit).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E0 | `POST /api/households` house, no `exclude` | whole template | 201, 11 rooms, 85 chores | pass |
| E1 | `exclude.rooms: ["bedroom-2"]` | 10 rooms, no `bedroom-2`, its chores gone, `choreCount` consistent | 201, 10 rooms, 75 chores, counts equal | pass |
| E2 | `exclude.rooms: ["kitchen"]` | no kitchen chores, others unchanged | 201, 0 kitchen chores, 10 rooms, other chores identical in number | pass |
| E3 | `exclude.appliances: [{kitchen, fridge}]` | no fridge, its chores gone, room chores stay | 201, no fridge, kitchen 17 → 15 chores, `choreCount` 15 | pass |
| E4a | `exclude.chores: ["kitchen--coffee-machine-wipe"]` | only that chore missing | 201, 84 of 85, chore missing | pass |
| E4b | same chore ID with `kitchen` also excluded | accepted | 201 | pass |
| E5 | first due days of an excluded household | inside the first cycle | 0 chores outside the window | pass |
| E6 | 10 invalid `exclude` values: unknown room, appliance type the room lacks, string, `rooms` not an array, non-string entry, 201 entries, unknown chore ID, every room, `null`, `[]` | 400 on `exclude` only, nothing written | all 400 with `fields` = `exclude`; `GET /api/me` identical before and after | pass |
| E7 | no token, and a bogus token | 401 | 401, 401 | pass |
| E8 | `templateId` other than the house with `bedroom-2` excluded | 400 (room not in that template) | 400, `Unknown room "bedroom-2"` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops. All 270 tests pass, every requirement R1-R7 is verified by a test and an exploratory check.
