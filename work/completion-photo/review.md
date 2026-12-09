---
task: completion-photo
artifact: review
round: 1
plan_version: 1
reviewed_commit: 2f84a2b    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: completion-photo, round 1

## Reviewed

- `git diff main...2f84a2b`: 22 files, +1056 / -21 lines (production: 9 files in `api/src`, +271 / -19; plus 4 configuration files, as the plan's Size section lists)
- build: none (web untouched; the API has no build step); test: 201 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `0906bc6` | 1. Configuration and the bucket | conforms; moving the `createApp` option to Increment 2 is justified (`no-unused-vars`) |
| 2 | `574dfe4` | 2. Photo store | conforms; only `code === 404` maps to `null` |
| 3 | `0563e9b` | 3. Image check | conforms; WebP needs 12 bytes, an empty Buffer sniffs as `null` |
| 4 | `8b84ebd` | 4. Firestore changes | conforms; `photo` picked explicitly (API-9), `setCompletionPhoto` in one transaction (DATA-5) |
| 5 | `410830b` | 6. Error message for 413 | conforms; binary units match body-parser and `MAX_PHOTO_BYTES` |
| 6 | `a386c7e` | 7. Emulator and rules | conforms; T11 never clears the shared emulator |
| 7 | `e046c2f` | 5. Routes | conforms; param handlers run before `parseImage` (SEC-5, SEC-9); write order as planned; see F1, F2 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `api/src/routes/households.js` (GET `PHOTO_PATH`) | GET labels the bytes with `contentType` from the Firestore record, not from the object. Two concurrent PUTs (A PNG, B JPEG) can write objects A, B, then metadata B, A: the object holds JPEG bytes and GET sends them as `image/png` | — | Accepted as debt: when the photo UI lands, send the object's own content type (`read` returns it with the bytes, from `file.download()` plus `getMetadata()`), or record it in `docs/KNOWN_ISSUES.md` |
| F2 | nit | `api/src/routes/households.js:32` | `../validation/photos.js` is imported before `../validation/households.js`; the other imports are sorted by path | — | Move the import after `../validation/households.js` with the next change to the file |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TODO(TD-completion-photo-1)` above the PUT route, row in `tech-debt.md`)
- Accepted as debt in this review: F1, F2

## Decision

Approved: continue with task-testing. F1 goes to `docs/KNOWN_ISSUES.md` or `docs/TECH_DEBT.md` in task-doc-updates.
