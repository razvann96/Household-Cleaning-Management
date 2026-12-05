---
task: auth-web-google
artifact: review
round: 2
plan_version: 2
reviewed_commit: dfc5f13    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: auth-web-google, round 2

## Reviewed

- `git diff main...dfc5f13`: 27 files, +3123 / -149 lines (of which `package-lock.json` +2050 and task files); production code: 8 code files, 266 changed lines, plus 2 locale files, `.env.example` and `package.json`, as in `dev-log.md`
- Round 2 commits: `237ea67`, `872e144`, `e058321`, `dfc5f13`
- build: ok; test: web 71 passed, 0 failed (17 files), API 0 failed (exit 0, unchanged code); lint: no problems (web and API)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1–6 | `710d064` … `3163072` | Steps 1–7 | reviewed in round 1, unchanged |
| 7 | `237ea67` | F3 | conforms; the sign-out has its own `try`, so the `PUT /me` error is the one rethrown and `user` is cleared (R3). The new test checks both |
| 8 | `872e144` | F2 | conforms; a move only, `safeRedirect` unchanged, T9 moved unchanged; the view no longer imports the router instance |
| 9 | `e058321` | F1 | conforms; a rejected sign-out keeps the route and shows the translated `auth.error.signOut` in a snackbar outside both layout branches (VUE-5); the `visualViewport` stub in `vitest.setup.js` is test setup only; `AppNavigation.vue` is 166 lines (VUE-1) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| None | | | | | |

## Previous findings

| ID | Status |
| --- | --- |
| F1 | fixed in `e058321` |
| F2 | fixed in `872e144` |
| F3 | fixed in `237ea67` |

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no new placeholders)
- Accepted as debt in this review: none. F1–F3 are fixed, so task-doc-updates no longer records them. The known issues in `dev-log.md` remain: store data kept after sign-out, and a sign-out in another tab is only seen at the next navigation

## Decision

approved: continue with task-testing. Still for task-testing: the 360 px app bar, the plan's two manual checks, and where the snackbar appears on a phone (above the bottom navigation).
