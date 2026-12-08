---
task: validation-messages
artifact: review
round: 1
plan_version: 1
reviewed_commit: 260e9cf    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: validation-messages, round 1

## Reviewed

- `git diff main...260e9cf`: 44 files, +788 / -105 lines (code: 18 production files, 12 locale files, 9 test files; the rest are task files)
- build: built (only the existing chunk-size warning); test: web 211 passed, 0 failed (26 files); API suite not run, no file in `api/` changed; lint: no problems (web and API)
- sizes: `TodayView.vue` 216, `RoomCheckoffDialog.vue` 236, `SettingsView.vue` 251, within the plan's limits (217, 237, 254)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `3adcc02` | 1. Reason module | conforms; `Map` plus `??` sends `null` and unknown statuses to `server`; T1 covers all nine cases |
| 2 | `e13f72c` | 2. Reason sentences | conforms; 14 sentences per language shortened, `retry` labels and `auth.error.popup`/`failed`/`signOut` unchanged; no vue-i18n special characters in the new texts; T2 present |
| 3 | `0bc7251` | 3. BaseState and the household store | conforms; without a `reason` the text is the same as before; the extra `null` assertion after the reload is a justified addition |
| 4 | `d46734e` | 4. Load errors (R3) | conforms; `RoomView` gives the rooms failure first; `loadReason` starts as `""` to match the prop type (recorded) |
| 5 | `839eb06` | 5. Write errors (R4–R8), 6. Tests, lint, sizes | conforms; R9 branches unchanged (409 on plain deletes, 409 on completion, 404 in the stores); field branches unchanged (R8); Step 6 has no commit of its own, recorded with its reason (GIT-3); the size deviation (200 added and 67 removed lines, not about 120) is recorded and within budget; see F1, F2 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/RoomCheckoffDialog.vue:101` | `failure?.fields?.minutes` now also matches a non-`ApiError` that has `fields`; nothing throws one today, and the plan chose this to drop the import | — | none; accepted |
| F2 | nit | `web/src/components/LanguageSwitcher.vue:28`, `RoomCheckoffDialog.vue:104` | the language-save reason has no test, and the check-off save is tested only with the `server` reason; R7 is covered by T7 (Settings), as the plan's test table says | TEST | none; task-testing can check the switcher in the running app |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; the new line counts of `TD-today-room-checkoff-F1` and `TD-member-settings-ui-F1` are recorded)
- Accepted as debt in this review: none (F1 and F2 are nits that need no change)

## Decision

Approved: continue with task-testing.
