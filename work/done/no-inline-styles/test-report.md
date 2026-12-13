---
task: no-inline-styles
artifact: test-report
round: 1
tested_commit: 2ca60c0
verdict: pass            # pass | fail
---

# Test report: no-inline-styles, round 1

## Environment

- Node.js 24.15.0, Windows 11 Pro, Git Bash; Firebase emulators (Firestore, Auth, Storage, in memory, project `demo-household-cleaning`) on OpenJDK 21.0.13; Playwright headless Chromium

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`) and test command: API 257 passed, 0 failed, 0 skipped; web 434 passed (58 files), 0 failed, 0 skipped
- build: passes; lint: no problems; e2e: 1 passed

| Plan test | Exists | Result |
| --- | --- | --- |
| C1 (build + grep) | yes (manual) | pass: `web/dist/assets/index-*.css` contains `.plain-list{padding:0;list-style:none}` |
| C2 (`grep -rn 'style="' web/src`) | yes (manual) | pass: no output (exit 1) |
| C3 (lint probe on stdin) | yes (manual) | pass: `` `style` attributes are forbidden  vue/no-static-inline-styles `` as error, exit 1 |
| C4 (visual, 360px and desktop) | yes (manual) | pass: E1–E2 |
| T* (all specs) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | C1, E1 | pass |
| R2 | C2, E1, E2 | pass |
| R3 | C3, E3, lint on the current code | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Temporary Playwright probe in the emulators (deleted after the run): `run seed`, sign in as `demo-apartment-1`, open Today (with "If you have more time" expanded), the room check-off dialog (room Baie), Chores, History, a room page at 360×780 and 1280×900; read the computed style of every visible `ul` | every list: `plain-list` class, no `style` attribute, `list-style-type: none`, padding 0, first `li` flush with the `ul` | all six list kinds (Today ×2, check-off `plain-list mb-4`, Chores 56 items, History 6 day groups, room 8 items) as expected at both widths; bottom margin 16px on each list, the browser default for `ul`, untouched by `pa-0` or the old inline style, so unchanged | pass |
| E2 | Same run: screenshots and `scrollWidth` | no bullets, no left indent, no horizontal scroll | screenshots show rows flush with headings, no bullets; `scrollWidth` 360 at 360px and 1280 at 1280px | pass |
| E3 | Lint probe with a bound style: `<li :style="{ color: c }">` in `src/components/ProbeList.vue` on stdin | no error (default options allow bindings, scope) | exit 0, no problems | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

Pass: continue with task-gitops.
