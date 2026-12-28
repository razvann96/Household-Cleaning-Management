---
task: ci-blob-test-fix
artifact: scope
version: 1
status: confirmed
branch: ci-blob-test-fix
roadmap_item: new
---

# Scope: Fix the failing web unit test in CI

## Goal

The `test` job of the GitHub Actions CI passes on `main` and on pull requests, so the required checks can go green.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The `getBlob` test no longer depends on which `Blob` class the runtime provides | Given Node 22 (CI) and Node 24 (local), when `npm --prefix web run test:unit -- --run` runs, then `http.spec.js` passes on both |
| R2 | The latest CI run is green | Given the branch is pushed, when CI runs, then `lint`, `build`, `test` and `e2e` all pass |

## Out of scope

- Changing `getBlob` in `web/src/api/http.js`: the production code is correct; only the test assertion is environment-dependent.
- Speeding up the 13-minute `e2e` job.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Test asserts the Blob's behavior (type, size, `arrayBuffer()` bytes) instead of `instanceof Blob` | Works with any Blob implementation; minimal change | Slightly weaker class check | chosen |
| Pin CI to Node 24 to match local | No test change | Hides the mismatch; Node 22 is the LTS the project targets | rejected |
| Switch the Vitest environment from jsdom to happy-dom | Might align globals | New dependency, risk to 61 other test files | rejected |

Sources:

- CI run 52360125246, job `test`: `expected Blob { size: 3, type: 'image/png' } to be an instance of Blob` at `web/src/api/__tests__/http.spec.js:158`.

## Constraints and assumptions

- Cause (assumed from the log and the passing local run on Node 24.15): on Node 22 the `Response.blob()` result comes from Node's own `Blob`, while the global `Blob` in the jsdom environment is jsdom's class, so `instanceof` fails. The planner confirms this by reproducing on Node 22 if possible.
- Only one test fails in CI: 547 of 548 pass.

## Impact

- Code areas touched: `web/src/api/__tests__/http.spec.js` (one assertion).
- Blast radius: low (test only).
- Increment budget: fits.

## Split and placeholders

Not needed.

## Follow-ups

- e2e-ci-speed: the `e2e` job takes about 13 minutes; look for a faster setup if it becomes a problem.

## Open questions

- None
