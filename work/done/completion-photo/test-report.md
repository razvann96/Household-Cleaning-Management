---
task: completion-photo
artifact: test-report
round: 1
tested_commit: f3a0a4f
verdict: pass            # pass | fail
---

# Test report: completion-photo, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro; Firebase emulators (Firestore 8080, Auth 9099, Storage 9199) for `demo-household-cleaning`, Temurin JDK 21.0.13; bucket `demo-household-cleaning.appspot.com`
- Exploratory checks: emulators started in memory (no `--import`/`--export`), `run seed` demo data, the API on 3000 with `api/.env.example` values and a second API on 3001 without `FIREBASE_STORAGE_BUCKET`; curl with `run token` tokens

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), then test: API 201 passed, 0 failed, 0 skipped; web 249 passed, 0 failed, 0 skipped
- Build (`npm --prefix web run build`): succeeds; lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`photos-api.test.js`) | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |
| T9 | yes | pass |
| T10 | yes | pass |
| T11 | yes (`storage-rules.test.js`) | pass |
| T12 | yes (`photos-validation.test.js`) | pass |
| T13 | yes (`config.test.js`) | pass |
| T14 | yes (existing suites) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E4 | pass |
| R2 | T2, E3 | pass |
| R3 | T3, T12, E5, E7 | pass |
| R4 | T4, E6, E7 | pass |
| R5 | T5, E2, E12 | pass |
| R6 | T6, E8 | pass |
| R7 | T7, E8, E9 | pass |
| R8 | T8, E14 | pass |
| R9 | T9, E10 | pass |
| R10 | T10, E11 | pass |
| R11 | T11, T13, E13; the test command starts the Storage emulator | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | PUT a 134-byte JPEG (`image/jpeg`) on a seeded completion as `demo-apartment-1` | 200, completion with `photo { contentType, size, uploadedAt }`, object in bucket | 200, `photo` `image/jpeg`, 134; one object `…/completions/<id>/photo`, `image/jpeg`, 134 bytes | pass |
| E2 | GET the photo | 200, `image/jpeg`, `Cache-Control: private`, same bytes | as expected, plus `X-Content-Type-Options: nosniff`; `cmp` equal | pass |
| E3 | PUT a PNG on the same completion, then GET | `photo.contentType` `image/png`, one object | 200 `image/png`, 70; one object `image/png`; GET returns the PNG bytes | pass |
| E4 | PUT a WebP | 200 | 200, `image/webp`, 34 | pass |
| E5 | PUT `image/gif`+GIF, `image/jpeg`+PNG, `image/webp`+JPEG, `text/plain`, no `Content-Type`, empty JPEG, JSON body | 400 | 400 `Send a JPEG, PNG or WebP image` each; invalid JSON with `application/json` gives 400 `Request body is not valid JSON` | pass |
| E6 | PUT 6 MB with JPEG header; PUT exactly 5 MiB | 413; 5 MiB accepted | 413 `Request body is larger than 5 MB`; 5 MiB → 200 (object 5242880 bytes) | pass |
| E7 | On a completion without photo: PUT mismatched bytes, then 6 MB | nothing stored | 400, 413; 0 objects, no `photo` field | pass |
| E8 | DELETE photo, then read the completion, GET and DELETE again | 204; no object, no field; 404 | 204; 0 objects; no `photo`; GET and DELETE 404 `Photo not found` | pass |
| E9 | PUT, GET, DELETE on an unknown completion (2020 day); malformed ID (`..%2F..%2Fx`); a completion ID of another chore | 404, nothing stored | 404 `Completion not found` each; 0 objects | pass |
| E10 | No token (GET, PUT of 6 MB), forged token; non-member `demo-studio-1` GET, PUT, DELETE | 401; 403; photo unchanged | 401 `Authentication required` (the 6 MB body too, not 413), 401 `Invalid or expired token`; 403 `Not a member of this household`; object still there | pass |
| E11 | History list with the photo completion first; history by `choreId` | `photo` with three keys; no path or bucket | `{ contentType, size, uploadedAt }`; no `households/`, `appspot` or `path` in the body | pass |
| E12 | `demo-apartment-1` PUTs a PNG; `demo-apartment-3` GETs and DELETEs it | any member may read and remove | GET 200 `image/png`, same bytes; DELETE 204 | pass |
| E13 | Client-SDK REST read of the object (`/v0/b/…/o/…?alt=media`) anonymously and with a member's token | denied | 403 `Permission denied. No READ permission.` both | pass |
| E14 | Undo (`DELETE …/completions/:id`) of a completion with a photo | 204, object gone | 204; 0 objects; GET photo 404 `Completion not found` | pass |
| E15 | API without `FIREBASE_STORAGE_BUCKET`: PUT a JPEG, GET, DELETE, history | PUT 500, nothing stored; GET/DELETE 404; other routes work (dev log) | PUT 500 `Internal server error`, no object, no field; GET and DELETE 404 `Photo not found`; history 200 | pass |
| E16 | API log after the checks | no errors, no tokens | no error lines, no token | pass |

Cleanup: both APIs and the emulators stopped (all ports free), the bucket held 0 objects at the end, temporary files deleted; `emulator-data/` untouched.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Stopping `firebase emulators:start` by ending its shell leaves the Firebase CLI (node) and the Firestore emulator (java) running and holding the ports; they must be ended by hand. Not caused by this task (Windows process handling) | minor |

## Decision

Pass: every plan test passes and every acceptance criterion is met. Continue with task-gitops.
