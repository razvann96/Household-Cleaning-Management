---
task: push-subscriptions-api
artifact: review
round: 1
plan_version: 1
reviewed_commit: f765c9d    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: push-subscriptions-api, round 1

## Reviewed

- `git diff main...f765c9d`: 12 files, +875 / -2 lines (production: 5 files, +225 / -2; tests: 2 files; task files: 5)
- build: none (API only, web not touched); test: 230 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `95fb272` | 1. Validation | conforms: `checkEndpoint` is the plan snippet (`href === endpoint`, leading-dot suffixes, `URL.canParse`); regex before `Buffer.from`; fixed messages, value rebuilt (SEC-9, API-4); T11/T12 table-driven, one case per bypass class (critique suggestion 3); see F1 |
| 2 | `88a47aa` | 2. Store | conforms: one transaction reads target and collection before any write (DATA-5); known endpoint returns before eviction and keeps `createdAt`; `excess = n − 9` gives 10 → 1 deleted + 1 added; `deletePushSubscription` returns a boolean, the digest caller ignores it (T13 passes) |
| 3 | `4e68372` | 3. Routes | conforms: validation before the store call (API-5); 201 + `Location` / 200, body `{ id }` only (API-3, API-9); uid only from the token (SEC-2); malformed and unknown IDs share one 404 body (critique suggestion 1). HTTP tests moved to increment 4: justified, the routes are unreachable until mounted |
| 4 | `f1dfbde` | 4. Wiring | conforms: both routers mounted with `requireAuth` before `/api/me`, fall-through comment added (critique suggestion 2); `server.js` passes only the public key; T1–T10 present |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/validation/push.js:50`, `:57` | After the exact-length regex, the byte-length checks cannot fail (87 base64url characters always decode to 65 bytes, 22 to 16); only the `0x04` check adds anything. Harmless and prescribed by the plan | JS-4 | none required; may drop the two length comparisons in a later change |

Checked without findings: SSRF bypasses (`#`/`?` tricks, lookalike and trailing-dot hosts, upper case, `:443`, percent-encoded host all fail `href === endpoint` or the host test); `__proto__` in `keys` (own property, fails the checks); path values like `..` or `%2E%2E` never reach Firestore; request logs show only the hash ID (R8, SEC-10); Express 5 forwards async store errors to the error handler (API-6); T8 seeds 10 documents and checks the oldest is gone; tests use their own uids in `PID`, away from `demo-digest-run` (TEST-4); no debug output or dead code.

## Previous findings

Not applicable (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; no `TODO` in the diff)
- Accepted as debt in this review: none (F1 needs no change)

## Decision

Approved: continue with task-testing. The manual morgan check from the plan is still open for task-testing.
