---
task: chores-edit-api
artifact: review
round: 1
plan_version: 1
reviewed_commit: 4743364    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-edit-api, round 1

## Reviewed

- `git diff main...4743364`: 12 files (7 in `api/`, 5 task files), +986 / -20 lines; production code 278 changed lines in 4 files, no new dependency
- build: not run (web untouched, per plan); test: API 103 passed, 0 failed; web 71 passed, 0 failed; lint: no problems (API and web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `d20b611` | 1. Validation | conforms: `!== undefined` filter keeps POST defaults out, explicit `null` still checked; `parseCreateChoreBody` unchanged in behaviour (POST tests pass) |
| 2 | `144a15a` | 2. Scheduling | conforms: four branches as planned; `sameRule` ignores `since`; critique S1 not applied, justified (checked: nothing in `validation/` imports `catalog/`, so no cycle; `db/firestore.js` has no import-time side effect) |
| 3 | `4a0ba38` | 3. Storage: `updateChore` | conforms: every read before any write (DATA-5); no room read when the place is unchanged; `{}` update skipped; counts correct (`target.chores` excludes, `from.chores` includes the chore); orphan path recounts only the target; S2, S3 applied; see F1 |
| 4 | `d56b14f` | 4. Storage: `addAppliance` (R8) | conforms: `getAll` before the first write, skipped when empty; `added`/`taken` indices aligned; orphan rule unchanged; auto-ID chores cannot pile up, since `deleteAppliance` removes every chore of the type in the room |
| 5 | `c730461` | 5. Route | conforms: 401/404/403/404 via existing params (D44); validation before any read (API-5); result mapping as planned; API-4 error shape |
| 6 | `dde4eb8` | tests vs list | justified: completes the plan's Risks check (response deep-equals the listed chore); see F2 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `api/src/db/households.js:418` | The target and source room reads are independent but awaited one after the other | JS-7 | Optional: read both with `Promise.all` |
| F2 | nit | `api/test/chores-write.test.js:480` | After the two refused PATCHes, "nothing written" is checked only through the chore's `appliance`; a wrong room count would be hidden by the later move, which recounts from the query | TEST-3 | Optional: compare `choresOf(path)` and both `choreCount`s before and after the refused calls |
| F3 | nit | `docs/ARCHITECTURE.md` (D61, D63) | A title change leaves completions' `chore.title` copy unchanged, as D61 does for rooms, but no decision states it for chores (DATA-8); D63 catalog IDs are no longer guaranteed after a move | DATA-8 | task-doc-updates: extend D61 to chore copies and record the D63 change, as the plan already notes |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed; no `TODO` in the diff)
- Accepted as debt in this review: none (F1, F2 optional; F3 goes to task-doc-updates)

## Decision

Approved: continue with task-testing.
