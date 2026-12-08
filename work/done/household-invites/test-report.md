---
task: household-invites
artifact: test-report
round: 1
tested_commit: 463c450
verdict: pass            # pass | fail
---

# Test report: household-invites, round 1

## Environment

- Node 24.15.0, Temurin JDK 21.0.13.1, Windows 11 Pro; Firebase Firestore and Auth emulators (project `demo-household-cleaning`, in memory, no import or export); API started from `src/server.js` on port 3100 with the emulator variables

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), web build: succeeded
- API (`npm --prefix api test`): 171 passed, 0 failed, 0 skipped
- Web (`npm --prefix web run test:unit -- --run`): 241 passed, 0 failed, 0 skipped
- Lint: no problems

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
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes | pass |
| T12 | yes | pass |
| T13 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T1, E1 | pass |
| R3 | T2, E14 | pass |
| R4 | T3, E3, E13 | pass |
| R5 | T4, E11, E18 | pass |
| R6 | T5, E8 | pass |
| R7 | T6, E4, E5 | pass |
| R8 | T7, E12, E13 | pass |
| R9 | T8, T11, E6, E10 | pass |
| R10 | T9, E7 | pass |
| R11 | T10, E15, E16 | pass |
| R12 | T8, E6, E15 | pass |
| R13 | T12, E17, E19 | pass |
| SEC-10 (plan's manual check) | T13, E20 | pass |

## Exploratory checks

Users were created in the Auth emulator and signed in with password; each made a profile with `PUT /api/me`. Household "Casa Test" (owner "Ana Owner") was created through the API.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | owner `POST /households/:h/invites` twice | 201, `Location` = DELETE address, two distinct 43-char base64url tokens, expiry now + 7 days | as expected; expiry 7.000 days | pass |
| E2 | read the stored invite in the Firestore emulator | `tokenHash` = SHA-256(token); token stored nowhere | fields `createdAt, createdBy, expiresAt, householdId, tokenHash`; hash matches; token absent | pass |
| E3 | owner `GET /households/:h/invites` | 200, 2 items newest first, keys `id, createdBy, createdAt, expiresAt` | as expected; `createdBy` = `{ uid, name: "Ana Owner" }` | pass |
| E4 | non-member previews the token | 200 with exactly `householdName, invitedBy, expiresAt, alreadyMember: false` | `{"householdName":"Casa Test","invitedBy":"Ana Owner",…,"alreadyMember":false}` | pass |
| E5 | owner previews own token | 200, `alreadyMember: true` | as expected | pass |
| E6 | alice (with display name), then bob (no display name) accept the same token | 200 `{ householdId }` each; `members[uid]` = `{ name, role: "member" }` (bob's name = e-mail); profiles end with the ID | as expected | pass |
| E7 | alice and the owner accept again | 200 each; household document unchanged; owner stays `owner` | as expected | pass |
| E8 | alice (member) POST, GET, DELETE invites | 403 ×3; still 2 invites | as expected | pass |
| E9 | a signed-in non-member GETs the household's invites | 403 (D44: 404 only for unknown IDs) | 403 `Not a member of this household` | pass |
| E10 | a user without a profile accepts | 409, not added | 409 `Create your profile first (PUT /api/me)`; not added | pass |
| E11 | owner revokes an invite; then preview, accept, delete again; unknown ID; malformed ID `bad!id` | 204, then 404 ×5 | as expected | pass |
| E12 | 10-char, 44-char and unknown 43-char tokens (preview and accept) | 404 | 404 ×4 | pass |
| E13 | set an invite's `expiresAt` to the past in the emulator; preview, accept, owner list | 410 ×2; not listed | 410 `This invite has expired` ×2; not listed | pass |
| E14 | with 1 active invite, owner creates 10 more | 9 × 201, then 409; 10 listed | as expected; `A household has at most 10 active invites` | pass |
| E15 | with 3 members, 8 more users accept one by one | 7 × 200, then 409; 10 members | as expected | pass |
| E16 | 12 users accept one token in parallel into a household of 1 | 9 × 200, 3 × 409; exactly 10 members | 9 × 200, 3 × 409, no other status; 10 members | pass |
| E17 | the five routes without a bearer token | 401 ×5 | as expected | pass |
| E18 | owner of another household DELETEs a Casa Test invite through her own household's path | 404; invite kept | as expected | pass |
| E19 | preview with a forged bearer token | 401 | 401 | pass |
| E20 | search the API's request log for every token used (4 real, 1 unknown, 1 malformed) | no token in the log; invite lines show `:token` | none found in 38 invite lines (e.g. `GET /api/invites/:token 200`); no 500 in the log | pass |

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
