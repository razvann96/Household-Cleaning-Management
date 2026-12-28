---
task: ci-blob-test-fix
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: ci-blob-test-fix

## Increment 1: plan step "1. Replace the class check"

- Commit: `3258e59` test(http): assert getBlob bytes instead of the Blob class
- Changes: `web/src/api/__tests__/http.spec.js`: removed `expect(blob).toBeInstanceOf(Blob)`; added a bytes assertion `[1, 2, 3]` via `blob.arrayBuffer()` after the `size` check
- Decisions: Prettier wrapped the new assertion over three lines; no other choices
- Tests: T1 (existing, modified): `getBlob` returns type `image/png`, size 3, bytes `[1,2,3]`; the 404 stays an `ApiError`
- Review focus: the assertion no longer depends on which `Blob` class the runtime provides
- Deviation from the plan: none; the `arrayBuffer()` risk did not occur on Node 24, so no fallback was needed

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 548 passed, 0 failed (before the Prettier wrap; `src/api` re-run after: 9 passed) |
| lint: `npm --prefix web run lint` | no problems |

## Notes for testing

- Node 22 is not installed locally; R1/R2 on Node 22 are confirmed only by the CI run on the pushed branch (T2).
