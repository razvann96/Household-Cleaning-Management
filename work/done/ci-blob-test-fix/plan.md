---
task: ci-blob-test-fix
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: Fix the failing web unit test in CI

## Summary

The `getBlob` test in `web/src/api/__tests__/http.spec.js` asserts `toBeInstanceOf(Blob)`. On Node 22 (CI) the blob returned by `Response.blob()` is Node's own `Blob`, while the global `Blob` in the jsdom environment is jsdom's class, so the check fails. The test will assert the blob's behavior (type, size, bytes) instead. No production code changes.

## Context

- `web/src/api/http.js:98`: `getBlob` returns `(await send(...)).blob()`; correct, out of scope.
- `web/src/api/__tests__/http.spec.js:158`: the only `instanceof Blob` assertion in `web/src` (checked with grep).
- `docs/standards/testing.md` TEST-3, TEST-7: keep the test essential; existing tests keep passing.
- Node 22 is not installed locally (Node 24.15 only), so the cause stays assumed from the CI log; the fix does not depend on the class at all.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/api/__tests__/http.spec.js` | modify | replace the `instanceof Blob` assertion with a bytes assertion |

## Steps

### Step 1. Replace the class check

In the test `getBlob resolves the bytes as a Blob and turns a JSON 404 into an ApiError`, remove `expect(blob).toBeInstanceOf(Blob);` and add, after the `size` assertion, a check of the content:

```js
expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([1, 2, 3]);
```

Keep the `type`, `size` and `ApiError` assertions as they are. Do not rename the test.

### Step 2. Run the checks locally, then push through task-gitops

Run the web unit tests and lint (commands below). R2 is verified by the CI run on the pushed branch (task-gitops / task-testing).

## Interfaces and data

None changed. No new dependencies.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/api/__tests__/http.spec.js` | `getBlob` returns type `image/png`, size 3 and bytes `[1,2,3]`, whatever `Blob` class the runtime provides; the 404 stays an `ApiError` | R1 | existing, modified |
| T2 | CI run on the pushed branch | `lint`, `build`, `test` and `e2e` pass on Node 22 | R2 | no test; check the GitHub Actions run |

Commands: `npm --prefix web run test:unit -- --run` (all pass, Node 24 locally), `npm --prefix web run lint` (reports nothing). R1 on Node 22 is confirmed by the CI `test` job.

## Placeholders and tech debt

None.

## Size

- Production code: 0 changed lines; test: 1 file, about 2 lines; new runtime dependencies: none
- Increment budget: fits

## Risks

- jsdom's `Blob` may lack `arrayBuffer()` on Node 24, where the result could be jsdom's class: the local run on Node 24 shows it; if it fails, read the bytes with `new Response(blob).arrayBuffer()` instead.
- The cause is assumed, not reproduced on Node 22: if CI still fails, the log shows the new assertion that fails, and the plan is revised.
