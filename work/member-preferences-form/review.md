---
task: member-preferences-form
artifact: review
round: 1
plan_version: 1
reviewed_commit: 4f6c451    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: member-preferences-form, round 1

## Reviewed

- `git diff main...4f6c451`: 2 code files (+194 / -182 lines), plus the task files
- build: succeeds (only the chunk-size warning that `main` also has); test: API 263 passed, web 519 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `47398b1` | 1. Create `MemberPreferencesForm.vue` | conforms: script (lines 23–79), template (83–169) and scoped CSS (171–194) match `main:SettingsView.vue` lines 32–88, 121–207 and 260–283 apart from whitespace (`diff -w`); multi-root, no wrapper; header comment as planned |
| 2 | `850fb11` | 2. Use it in `SettingsView.vue`, 3. Check | conforms: 104 lines, no `@/memberPreferences.js` import; `section.mb-6[data-testid=preferences]` kept; `household` and `onMounted` kept for appearance, away and status; import order alphabetical |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| — | — | — | none | — | — |

Checked: scope R1 (view 104 lines, component 194 lines, under VUE-1's ~200), R2 (no file under `__tests__` changed; the `watch` with `immediate: true` is still the only place that fills the form), R3 (lint, build); VUE-2 (the component reads the household and auth stores and changes data only through `updateProfile` and `ensureLoaded`); no leftovers, no new dependency, no security-relevant change.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none introduced)
- Accepted as debt in this review: none

## Decision

Approved: continue with task-testing (responsive day rows at 360 px and 600 px+, unsaved edits surviving a language change).
