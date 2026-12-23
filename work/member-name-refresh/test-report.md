---
task: member-name-refresh
artifact: test-report
round: 1
tested_commit: 17fb53b
verdict: pass            # pass | fail
---

# Test report: member-name-refresh, round 1

## Environment

- Node v24.15.0, Windows 11, Firebase emulators (Firestore, Auth, Storage; project `demo-household-cleaning`, in memory), no code change after the reviewed commit `6e9e8dc` (`git diff` outside `work/` empty)
- The machine cannot reach the GCE metadata server (`MetadataLookupWarning: ETIMEDOUT, ENOTFOUND`); relevant to the one failing test below

## Automated tests

- Clean install, build (`web`), test: API 265 passed, 1 failed, 0 skipped (3 runs, same result); web 523 passed, 0 failed (the parallel run was clean this time, see F1 of `review.md`); lint: no problems (API and web)
- The failing test is `api/test/health-ready.test.js` "GET /api/health/ready returns 200 …" (503 after its 3 s readiness timeout). It fails the same way on `main` (checked in a temporary worktree), so this task did not cause it; it does not touch the code of this task

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| `me.test.js` (existing) | yes | pass |
| `members-api.test.js`, `invites-api.test.js`, `households-write.test.js` (existing) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T2 | pass |
| R3 | T1, E3 | pass |
| R4 | T3, E2 | pass |

## Exploratory checks

Real HTTP against the app with emulators; users, households and invites created through the API.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Alice creates a household, Bob joins by invite; both renamed in Auth; Alice `PUT /api/me`, then Bob | After Alice: her name and role updated, Bob's old name kept; after Bob: his name updated too; roles unchanged | As expected: `Alice Renamed` (owner), then `Bob Renamed` (member) | pass |
| E2 | Alice `PUT /api/me` again with no change | 200, members unchanged | 200, unchanged | pass |
| E3 | Bob leaves (204), is renamed, `PUT /api/me` | 200; Bob not added back to the household | 200; members hold only Alice | pass |
| E4 | `PUT /api/me` without a token and with a bad token | 401 | 401, 401 | pass |
| E5 | `PUT /api/me` with a body `{displayName: "Hacker", name: "Hacker"}` | The body is ignored; the name still comes from the token | Member name unchanged (`Alice Renamed`) | pass |

Emulators stopped by `emulators:exec` (in-memory data), the temporary worktree removed.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `api/test/health-ready.test.js` "returns 200 with status ready" fails on `main` and on this branch when the machine cannot reach the GCE metadata server (the Firestore client's credential lookup exceeds the 3 s readiness timeout, 503) | minor |
| The web unit suite is flaky under the full parallel run (timeouts in `householdExit.spec.js`, `sessionExit.spec.js`, `guard.spec.js`); passed this round, failed in earlier rounds (already accepted in `review.md` F1) | minor |
| Sign-in reads one household per `householdIds` entry and no membership cap exists (see `plan.md` Risks) | minor |

## Decision

Pass: every acceptance criterion is met and every test of this task passes. The one failing automated test is unrelated and fails identically on `main`; it is recorded above for the user to confirm. Continue with task-gitops.
