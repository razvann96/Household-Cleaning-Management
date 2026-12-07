---
task: chore-form-more-options
artifact: review
round: 1
plan_version: 1
reviewed_commit: 4abadd1    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chore-form-more-options, round 1

## Reviewed

- `git diff main...4abadd1`: 10 code files, +598 / -28 lines (production 385 changed lines in 8 files, 333 without the locale files; tests 236)
- build: built (Vite chunk size warning only); test: 136 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `6cc8b2f` | 1. `days.js` | conforms; `isDay` round trip refuses `2026-02-30` (T1), same behaviour as the API helpers |
| 2 | `150803a` | 2. `applianceLabel.js` and `RoomView.vue` | conforms; body moved unchanged, three call sites through `label` |
| 3 | `4f34d21` | 3. `choreForm.js` | conforms; dueOn check behind `today` (critique suggestion 1); diff against `toForm(chore)` gives no spurious change; RoomView "nine fields" test moved here, justified (GIT-3) |
| 4 | `5642229` | 6. Locale files | conforms; same keys in `ro` and `en`; see F4 |
| 5 | `1dae3da` | 4. `ChoreMoreOptions.vue` | conforms; `defineModel` per field, no prop mutation; appliance items built here instead of in the dialog, justified (keeps the dialog short); see F2, F3 |
| 6 | `ad00fa0` | 5. `ChoreFormDialog.vue` | conforms; `watch(errors)` replaces `openOnError()` and covers local and API errors (T9, T10 collapse the section first); see F1 |

Every plan step has an increment; deviations are recorded and justified. The budget overrun (385 lines against ~300) is recorded in `dev-log.md` as accepted by the user.

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/components/ChoreFormDialog.vue` | 213 lines, past VUE-1's ~200; the added code is only bindings, the reset, the check context and the watch | VUE-1 | split the dialog (for example the repeat block into its own component) in a later task; accepted as debt |
| F2 | minor | `web/src/components/ChoreMoreOptions.vue:72-113` | the effort and importance toggles have only an `aria-label`; a sighted user sees "Low / Normal / High" without saying it is the importance (the Repeat toggle has the same pattern, but its labels name the repeat) | VUE-6 | show the field name above each toggle (for example a small caption with `rooms.chore.form.effort` / `importance`); accepted as debt, task-testing checks it at 360 px |
| F3 | nit | `web/src/components/ChoreMoreOptions.vue:25`, `web/src/choreForm.js:8` | `LEVELS = [1, 2, 3]` defined twice | JS-6 | export `LEVELS` from `choreForm.js`, as `NOTIFY`, and import it in the section |
| F4 | nit | `web/src/i18n/locales/rooms/ro.json` (`error.dueOn`) | "de azi până la 2 ani înainte" reads unnaturally | VUE-5 | "Alege o zi de azi până peste cel mult 2 ani." or similar |

Checked without finding: security (no new input reaches anything but the existing API endpoints, which validate; no `v-html`); the due day uses the household's zone (`todayIn(chores.timezone)`, D29), `""` and `null` mean no choice in check, body and diff; `errors` reset at opening runs the watch with no keys, so the section stays collapsed (R1); tests T1–T10 check the requirements, and the existing tests changed only where R7 changed the body (TEST-7); no debug output or dead code.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholder)
- Accepted as debt in this review: F1, F2 (F3, F4 nits, accepted)

## Decision

Approved: continue with task-testing.
