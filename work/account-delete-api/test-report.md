---
task: account-delete-api
artifact: test-report
round: 1
tested_commit: cb8372a
verdict: pass            # pass | fail
---

# Test report: account-delete-api, round 1

## Environment

- Node.js v24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300
- Firebase emulators (firebase-tools 15.38.1; Firestore 8080, Auth 9099, Storage 9199), project `demo-household-cleaning`, in memory (no import or export); catalog and demo data from `run seed:catalog` and `run seed` (re-seeded between runs); API from `node --env-file=.env src/server.js` with `api/.env` from the example (deleted afterwards)

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`) and test command: API 257 passed, 0 failed, 0 skipped; web 409 passed, 0 failed, 0 skipped (55 files). No build: the API has no build step and the web is untouched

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
| R1 | T1, checks E1, E2, E3, E13 | pass |
| R2 | T2, checks E4, E14 | pass |
| R3 | T3, checks E6, E8, E10 | pass |
| R4 | T3, checks E6, E7 | pass |
| R5 | T3, check E6 | pass |
| R6 | T2, T3, checks E4, E6, E10, E14 | pass |
| R7 | T2, checks E4, E6, E15 | pass |
| R8 | T4, T5, checks E11, E12 | pass |
| R9 | T6, check E9 | pass |

## Exploratory checks

Requests to the running API with emulator ID tokens (a Node script with fetch; results read with the Admin SDK). Demo users `demo-apartment-1` (owner), `-2`, `-3` (members), `demo-studio-1` (sole owner). Tokens with an older or missing `auth_time` were made by editing the payload of an emulator token (unsigned).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `DELETE /api/me` with no token, with `Bearer not-a-token` | 401 | 401, 401 | pass |
| E2 | As `demo-studio-1` with `auth_time` 6 min old | 403 "Recent sign-in required", nothing changes | 403 with that body; household, profile and Auth user remain | pass |
| E3 | Token without `auth_time` | 403 | 403 "Recent sign-in required" | pass |
| E4 | `demo-studio-1` creates an invite, a push subscription and a completion photo through the API, then deletes with a fresh token | 204; all gone | 204 in 192 ms; household document gone, `rooms`/`chores`/`completions`/`stats` 0, 0 objects under `households/demo-studio/`, 0 invites, no profile, 0 `pushSubscriptions`, no Auth user | pass |
| E5 | Same token after E4: `DELETE`, `GET`, `PUT /api/me` | 401 (emulator looks the user up) | 401 ×3; no profile recreated | pass |
| E6 | A1 and A2 each complete a chore (25 min, a `stats` month), A1 creates an invite and a photo, then A1 deletes | 204; A2 owner, A1 out, chores to the pool, completions anonymized with photo, A1 minutes and invites gone | 204; `ownerId` A2, `memberIds` [A2, A3], A2 `owner`; A1's 12 chores `assignee: null`; 118/118 A1 completions `by: { uid: null, name: null }`, total 304 unchanged, A2's 90 unchanged; photo field and object kept, minutes kept; stats `{ A1: 25, A2: 25 }` → `{ A2: 25 }`; 0 A1 invites; no profile, no Auth user | pass |
| E7 | A2 and A3 use the household after E6: household, history page, plan, calendar, the anonymized photo, A2's export | all 200; anonymized rows; no A1 trace in the export | 200 ×6; 17 rows with `uid: null` on the first history page; export has no `demo-apartment-1` | pass |
| E8 | New owner A2 and member A3 create an invite | 201 and 403 | 201, 403 | pass |
| E9 | A3 undoes A1's anonymized completion of today (25 min) | 204, completion gone, stats unchanged, no `null` key | 204; gone; `stats` identical; no `"null"` key | pass |
| E10 | Plain member A3 deletes | 204; owner unchanged, A3 out, completions anonymized | 204; `ownerId` A2, `memberIds` [A2]; 0 completions with A3's uid; no Auth user | pass |
| E11 | Profile listing a missing household with a leftover chore and Storage object, plus a household it is not a member of | 204; leftovers removed, other household untouched | 204; chore and object gone; `demo-apartment` members unchanged; profile and Auth user gone | pass |
| E12 | Auth user without a profile | 204, Auth user gone | 204; gone | pass |
| E13 | `auth_time` 4 min old | 204 | 204 | pass |
| E14 | Last member A2 deletes the now sole-member household | 204; household deleted whole | 204; household, completions, objects and A2's invites gone | pass |
| E15 | Plan's manual check: `curl -X DELETE -H "Authorization: Bearer $(npm --prefix api run -s token -- demo-studio-1)" -i http://localhost:3000/api/me` | 204; profile and Auth user gone | `HTTP/1.1 204 No Content`; Auth lookup returns no user; `users/demo-studio-1` 404 | pass |

The repository's manual checks (README) cover the web UI; none applies to this API-only route (UI in `account-data-ui`).

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None beyond those the plan already lists for task-doc-updates (left households keep the name; an older token can recreate an empty profile, which the emulator prevents, E5) | |

## Decision

Pass: continue with task-gitops.
