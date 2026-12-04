---
task: web-i18n
artifact: review
round: 1
plan_version: 1
reviewed_commit: 23185cf    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: web-i18n, round 1

## Reviewed

- `git diff main...23185cf`: 17 files, +660 / -17 lines (12 code and test files, +333 / -17; the rest task files)
- build: succeeds; test: API 7 passed, web 12 passed, 0 failed; lint: no problems (ESLint, oxlint, Prettier in `api/` and `web/`)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `7cd4211` | 1. Translation files per feature (+ step 2 message loading) | conforms; moving the glob and `buildMessages` forward is justified (GIT-3: the old imports would break the tests). Critique S1 applied (`curly`). T5 adds a non-empty check, so an empty glob cannot pass |
| 2 | `75362b2` | 2. `i18n/index.js` | conforms; both storage calls in `try`, locale and `<html lang>` set before the write (R4). Critique S4 applied: `DEFAULT_LOCALE` used by T3 (JS-6) |
| 3 | `b56290e` | 3. `LanguageSwitcher.vue` | conforms; `choose` passes the ref, as the plan requires; `role="group"` with translated label, `aria-pressed`, `lang`, 44×44 px buttons, state not by colour alone (VUE-1, VUE-5, VUE-6) |
| 4 | `cba3a3a` | 4. `App.vue` + T1 | conforms; critique S2 and S3 applied (RO clicked back, status text asserted instead of the identical `<h1>`) |
| 5 | `2894784` | 2. T2 strengthened | conforms; resetting `<html lang>` makes T2 catch a factory that skips it (R5 at startup) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | | | None | | |

Checked without finding: `buildMessages` is pure and ignores files whose name is not a supported locale; `readSavedLocale` allow-lists the stored value (SEC-9); every test file that calls `setLocale` resets storage, `<html lang>` and mocks in `afterEach` (TEST-4); `HomeView.spec.js` changes only import paths (TEST-7); no debug output, dead code or unused exports; `main.js` and the API untouched; production code 8 files, +124 / -11, no new dependency (budget).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed, none present)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing. R7 (layout at 360/768/1440 px, phone, 44 px buttons, screen reader label) is left to the manual check the plan describes.
