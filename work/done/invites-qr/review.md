---
task: invites-qr
artifact: review
round: 1
plan_version: 1
reviewed_commit: 1272647
verdict: approved
---

# Code review: invites-qr, round 1

## Reviewed

- `git diff main...1272647`: 11 files (6 code and lock files, 5 task files), +631 / -2 lines; production code about 45 lines in 3 files plus `package.json`
- build: built; test: 537 passed, 0 failed; lint: no problems (web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `2e9a4c3` | 1. Dependency | conforms: only `qrcode` 1.5.4 (exact) added to runtime dependencies |
| 2 | `5072290` | 2. Texts | conforms: keys and wording as in the plan, en and ro have the same keys |
| 3 | `fef8b71` | 3. Component | conforms: code, template and options as planned; T1-T3 present; no `v-html`, data URL only used as `img` `src` |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/NewInviteLink.vue:34` | `downloadQr` clicks an anchor that is not attached to the DOM; this works in current browsers, so no change is needed | - | none |

## Previous findings

Not applicable (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (there are no placeholders)
- Accepted as debt in this review: none (F1 needs no action)

## Decision

approved: continue with task-testing. The manual scan check from `dev-log.md` ("Notes for testing") remains for that phase.
