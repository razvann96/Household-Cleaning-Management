---
task: web-layout-shell
artifact: review
round: 1
plan_version: 1
reviewed_commit: 893fbfa    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: web-layout-shell, round 1

## Reviewed

- `git diff main...893fbfa`: 32 files (26 outside `work/` and the lock file), about +470 / -100 lines of source and tests; production code about 300 lines gross in 10 code files (`SettingsView.vue` is largely the moved `HomeView.vue`, so the net is lower)
- build: succeeds; test: 26 passed, 0 failed (web; `api/` is untouched, so its tests were not run); lint: no problems (ESLint and Prettier)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `287e0e6` | 1. Dependencies and test setup | conforms; `vuetify` is the only new runtime dependency, `vite-plugin-vuetify` is dev-only; `server.deps.inline` is under `test`, as the critique advised |
| 2 | `8418cbb` | 2. Plugin and `main.js` | conforms; factory, not a singleton (TEST-4); the 960px breakpoint is set; the contrast figures in the dev log are correct for the hex values |
| 3 | `2ceda1b` | 3. Translations | conforms; same keys in `ro` and `en`; `home` is deleted in increment 5 with its last user, which keeps the tests green |
| 4 | `9705db4` | 4. Base components | conforms; `BaseState` validates `type`, uses `alert` only for `error`, and the text is always visible; no `<main>` in `BasePage` |
| 5 | `60155ce` | 5-8. Views, router, navigation, `App.vue`, tests | conforms; the merge of four steps into one commit is justified (the tests must pass at every commit) and changes no result; `TODO(TD-web-layout-shell-1/2)` are in place |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/__tests__/App.spec.js:42` | `afterEach` clears `document.body.innerHTML` but never unmounts the wrappers mounted with `attachTo`, so Vue instances and the Vuetify layout are left alive until the worker ends; harmless today, but it can leak listeners between tests as the file grows | TEST-4 | optional: keep the wrapper in a variable and call `wrapper.unmount()` in `afterEach` |

## Previous findings

First round: none.

## Checks that found nothing

- R1-R10 each have an implementation and a test (T1-T10); the tests check behaviour (links per layout, `aria-current`, titles, not-found, language switch, status), not implementation details.
- Security: no `v-html`, no raw HTML from data, no secrets, no Firestore access; the new text all goes through vue-i18n (VUE-5); the `v-app-bar` title uses `common.appName`, which already exists.
- VUE-1, VUE-4 (all routes lazy), VUE-6 (the language switcher buttons are 44px; the bottom links are 64px high, checked by hand in the dev log), VUE-9 (lint clean).
- No leftovers: `HomeView.vue`, `locales/home` and the old header and its style are removed; no debug output and no unused files.
- The only change to an existing test is the `HomeView.spec.js` move and the `App.spec.js` rewrite, both announced in the plan (T7, T9): TEST-7 holds, since the header that the old language test used is gone and T7 covers the same behaviour on the new navigation.

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (`TD-web-layout-shell-1` in `PlaceholderView.vue`, `TD-web-layout-shell-2` in `SettingsView.vue`)
- Accepted as debt in this review: F1 (nit; no tech-debt row needed)
- For task-doc-updates: KI-web-foundation-1 in `docs/KNOWN_ISSUES.md` is closed by R6.

## Decision

approved: continue with task-testing.
