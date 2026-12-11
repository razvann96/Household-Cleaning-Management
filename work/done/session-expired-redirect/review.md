---
task: session-expired-redirect
artifact: review
round: 1
plan_version: 2
reviewed_commit: 0a162e8    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: session-expired-redirect, round 1

## Reviewed

- `git diff main...0a162e8` (code, without `work/`): 10 files, +272 / -6 lines; production: 6 files, +99 / -6
- build: success; test: 398 passed, 0 failed (web; API untouched); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `21e1deb` | 1. Auth store | conforms: flag set before `user`, `leaving` reset in `finally`, `endSession()` early return (critique C1); by reading, T1, T2, T3 and T3b each depend on the branch they name; Firebase `signOut` still runs on both paths (SEC-3) |
| 2 | `f89f7f9` | 2. `sessionExit.js` | conforms: `toSignIn` private, `http.js` still imports no store or router (VUE-3, D203); the redirect is an internal `fullPath` and SignInView still passes it through `safeRedirect`; T6's no-user case on not-found is a justified deviation (it checks the `auth.user` condition, R5) |
| 3 | `ad8348e` | 3. App.vue | conforms: uid watch unchanged (sync, so `household.forget()` runs before the pre-flush session watch); T8 extended without weakening (TEST-7). No automated test fails if the `watchSession(router)` line is removed; the wiring rests on the manual two-tab check (TEST-8) in task-testing |
| 4 | `baae05a` | 4. SignInView notice, 5. Messages | conforms: same key in RO and EN (VUE-5); merged commit justified |

Commits: four `feat(auth|web)` subjects in Conventional Commits form, one step each, files as listed in `dev-log.md` (GIT-2, GIT-3).

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/__tests__/sessionExit.spec.js:40` | `watchSession`'s stop function is never called, so each test leaves its watch and API listener registered; harmless today (own Pinia per test, `onApiError` mocked) | TEST-4 | optional: call the returned stop function at the end of each test |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: F1

## Decision

Approved: continue with task-testing. The manual two-tab check (TEST-8) and a 401 on a protected page (token revoked, or the user deleted in the Auth emulator) are the cases to exercise; the first one also covers the App.vue wiring.
