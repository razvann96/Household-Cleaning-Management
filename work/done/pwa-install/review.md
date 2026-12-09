---
task: pwa-install
artifact: review
round: 1
plan_version: 2
reviewed_commit: 8c8880c    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: pwa-install, round 1

## Reviewed

- `git diff main...8c8880c`: 25 files, +10417 / -4348 lines (20 under `web/`, of which `package-lock.json` +9608 / -4340; 5 task files)
- build: built, PWA `generateSW`, precache 47 entries (1493.67 KiB); test: web 249 passed, 0 failed; API 188 passed, 0 failed on the second run (the first run failed `test/chores-write.test.js` as a whole file, with no subtest and no error output; the task changes no API file; the dev log reports a similar one-off failure in `households.test.js`); lint: no problems
- Lock file: an entry-by-entry comparison with `main` finds 327 added packages, none removed, and 4 changed (Babel patch bumps), as the dev log says; the large `-` count is a reordering in the diff

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `31da87e` | 1. Dependencies | conforms; caret ranges as in the rest of `package.json` |
| 2 | `7520b05` | 2. Build configuration | conforms; no `runtimeCaching`, `/api/` denied for the navigation fallback; see F1 |
| 3 | `e534162` | 3. Install store | conforms to the plan's snippet; `install()` drops the event before `prompt()`, so a second click cannot reuse it |
| 4 | `678c2b8` | 7. Texts | conforms; the order change is justified; the Romanian texts use ș/ț with a comma below |
| 5 | `5dd4796` | 4. InstallCard.vue | conforms; the `ios.intro` line and `text-wrap` are recorded decisions |
| 6 | `3bcf5eb` | 5. UpdateSnackbar.vue, 8. Test setup | conforms to the plan; see F2 |
| 7 | `d6fb097` | 6. Shell and pages | conforms; existing specs unchanged apart from the additive `pinia` return (TEST-7) |

Every plan step has an increment. T1–T8 exist and check their requirements. R1–R3 have no unit tests by design: they are checked on the build (dev log Commands) and again in task-testing.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/vite.config.js:40` | `navigateFallbackDenylist` denies only `/api/`. Firebase Hosting (`deploy`) reserves `/__/`, for example `/__/auth/handler` and `/__/firebase/init.json`. Once the worker controls an origin that serves these paths (the app opened on `<project>.firebaseapp.com`, or the auth domain moved to the app's origin by `pwa-standalone-sign-in`), the worker answers the sign-in navigation with `index.html` and Google sign-in breaks. Not triggered on localhost today | — | Add `/^\/__\//` to `navigateFallbackDenylist`, at the latest in `deploy` or `pwa-standalone-sign-in` |
| F2 | minor | `web/src/components/UpdateSnackbar.vue:11-17` | With `timeout="-1"` and no close action, the member cannot dismiss the snackbar: it stays at the top until they reload. The comment "Closed without a reload, the new version loads at the next visit" describes a path that does not exist | JS-5 | Add a translated "Later" action that sets `needRefresh` to false, or correct the comment to say the offer stays until a reload |

## Previous findings

None: first round.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (the task adds no placeholder)
- Accepted as debt in this review: F1 (removed by `deploy` or `pwa-standalone-sign-in`, whichever comes first), F2

## Decision

Approved: no blocker or major finding. Continue with task-testing. The flaky API test file (one failed run in two, here and in the dev log) is outside this task; task-doc-updates should record it in `docs/KNOWN_ISSUES.md`.
