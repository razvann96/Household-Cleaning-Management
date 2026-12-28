---
task: ci-blob-test-fix
artifact: pr
branch: ci-blob-test-fix
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/90
---

# test(http): assert getBlob bytes instead of the Blob class

## Summary

The `getBlob` unit test failed in CI on Node 22 because `instanceof Blob` compares against jsdom's `Blob`, while `Response.blob()` returns Node's own class. The test now asserts the blob's behavior (type, size, bytes), so it passes on any runtime. No production code changes.

## Changes

- `web/src/api/__tests__/http.spec.js`: removed `expect(blob).toBeInstanceOf(Blob)`; added a bytes assertion `[1, 2, 3]` via `blob.arrayBuffer()`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
```

Local run on Node 24: 548 passed. On Node 22 the CI `test` job confirms R1; the CI run of this pull request confirms R2 (`lint`, `build`, `test`, `e2e` green).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- e2e-ci-speed: the `e2e` job takes about 13 minutes; look for a faster setup if it becomes a problem.
