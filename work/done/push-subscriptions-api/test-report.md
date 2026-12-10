---
task: push-subscriptions-api
artifact: test-report
round: 1
tested_commit: 078e2bf
verdict: pass            # pass | fail
---

# Test report: push-subscriptions-api, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro (10.0.26300), OpenJDK 21.0.13.1
- Firebase emulators (Firestore, Auth; project `demo-household-cleaning`, in memory); no push service called
- Exploratory checks: the API started with `node src/server.js` twice (with freshly generated VAPID keys, and without them), driven by a script; tokens from Auth emulator sign-ups

## Automated tests

- Clean install (`npm --prefix api ci && npm --prefix web ci`), then test: API 230 passed, 0 failed, 0 skipped; web 249 passed, 0 failed (34 files)
- Build: `npm --prefix web run build` succeeds (web not touched)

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
| T11 | yes (accept and reject tests) | pass |
| T12 | yes | pass |
| T13 | yes (`runDigest deletes a subscription the push service reports gone (410)…`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1–T3, E1–E3 | pass |
| R2 | T4, E4, E6, E17 | pass |
| R3 | T5, E5, E12 | pass |
| R4 | T6, T11, E7 | pass |
| R5 | T7, T12, E8, E9 | pass |
| R6 | T8, E11, E13 | pass |
| R7 | T9, T10, E14, E15 | pass |
| R8 | T4, T6, E7, E8, E18 (also the manual morgan check from the plan) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/push/public-key` with a token, VAPID set | 200, body only `{ publicKey }` = configured key | 200, the generated key | pass |
| E2 | same without a token; with a forged token | 401; 401 | 401; 401 | pass |
| E3 | API without `VAPID_*`: with a token; without | 503 `{"error":"Push not configured"}`; 401 | as expected | pass |
| E4 | POST a `toJSON()`-shaped FCM subscription (`expirationTime: null`) | 201 `{ id }` = SHA-256 base64url, `Location`, one doc with `endpoint`, `keys`, `createdAt`, no `expirationTime` | as expected | pass |
| E5 | POST the same endpoint with new keys | 200, same id, one doc, new keys, `createdAt` unchanged | as expected | pass |
| E6 | POST Mozilla, Apple and WNS endpoints (WNS with a percent-encoded `?token=`) | 201 each | 201 ×3, 4 docs | pass |
| E7 | POST 25 bad endpoints: not a URL, `http:`, `wss:`, `127.0.0.1`, `localhost:3000`, `169.254.169.254`, `:443`, `:8443`, user info, `\@`, lookalike and no-dot suffixes, bare `push.apple.com`, upper case, trailing dot, `#`/`?` tricks, dot segments, `%2E` host, Cyrillic homograph, 2049 characters, number, object, array, `null` | 400 with `fields.endpoint`, input not echoed, nothing stored | all as expected, 0 docs | pass |
| E8 | POST 13 bad `keys`: padded, standard base64, 64 bytes, first byte 0x02, `auth` 15/17 bytes, missing `auth`, extra field, `__proto__`, numbers, array, missing, `null` | 400 with `fields.keys`, no echo, nothing stored | all as expected, 0 docs | pass |
| E9 | POST empty, array, string, `null`, invalid JSON and 150 kB bodies | 4xx, never 500 | 400 ×5, 413 for 150 kB; 0 docs | pass |
| E10 | POST and DELETE without a token | 401, 401 | 401, 401 | pass |
| E11 | 10 seeded devices (increasing `createdAt`), POST an 11th | 201, 10 docs, oldest gone, new present | as expected | pass |
| E12 | at 10 devices, POST a known endpoint again | 200, still 10, none evicted | as expected | pass |
| E13 | 14 concurrent POSTs of new endpoints for one new member | all succeed, exactly 10 docs left | 201 ×14, 10 docs | pass |
| E14 | DELETE another user's ID; `__x__`, 44 characters, unknown well-formed ID; raw `..`, `%2E%2E`, `%2F..%2Fx` (sent with `node:http`, since `fetch` resolves `..` to `/api/me/` before sending) | 404 `{"error":"Push subscription not found"}` each; owner's doc kept | as expected | pass |
| E15 | DELETE own subscription, then again | 204, then 404 | 204, then 404 | pass |
| E16 | `PUT`/`GET /api/me` after the new mounts; `GET /api/me/push-subscriptions`, `PATCH .../:id` | 201/200; 404, 404 (no such routes) | as expected | pass |
| E17 | after `PUT /api/me`, call `listPushTargets()` (the digest reader) | the member with 3 subscriptions; endpoint and latest keys as saved | as expected | pass |
| E18 | manual check from the plan: search all 79 push-route morgan lines and every response body for the endpoints, their tokens and the keys | no match; logs show only the path and the hash ID | no match, e.g. `DELETE /api/me/push-subscriptions/FNK6Z6…ggbw 401` | pass |

Temporary data lived only in the in-memory emulators, stopped by `emulators:exec`; the API processes were stopped; the working tree is clean.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Shared device (out of scope by the user's choice): an endpoint saved by one member stays theirs; another member who signs in on that browser and saves it gets a second document under their own uid, so both receive the device's digests until `daily-digest-ui` deletes the subscription on sign-out | low |

## Decision

Pass: continue with task-gitops.
