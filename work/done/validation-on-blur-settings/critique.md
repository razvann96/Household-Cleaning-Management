---
task: validation-on-blur-settings
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: validation-on-blur-settings, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R7 map to T1-T6; R8 holds because a disabled input cannot be focused and `checkForm` skips unavailable days (verified in `memberPreferences.js`, template `:disabled`) |
| One logical increment; existing behavior keeps working | pass | `save()` untouched in both forms |
| Within the increment budget (files, lines, dependencies) | pass | 2 production files, about 25 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1-T5 new, T6 existing; unit and lint commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 99 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5 and VUE-7: one `error-messages` path, same check as Save |
| Consistent with `docs/ARCHITECTURE.md` | pass | web only, no API or data change |
| No over-engineering | pass | one small helper per form, reuses `checkForm` and `checkSchedule` |
| Placeholders recorded, with what removes them | pass | none needed; chore fields are the named follow-up |
| Snippets correct and secure | pass | see suggestions |
| Risks identified | pass | Save click blurring first; `quietHours` kept until Save |

Verified against code: `checkSchedule` returns `digestTime`, `from`, `to` and `quietHours` as described; From and To are checked only while `form.quiet`; `quietHours` is set only when From is valid and equal to To, so a blur on To never sets it. Test files and the `minutes-tue` and `digest-time` test ids exist.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| none | | | |

## Suggestions

- The `{ [day]: _old, ...rest }` pattern will probably fail ESLint's default `no-unused-vars` (`ignoreRestSiblings` is off). Use the plan's own fallback from the start: `const next = { ...errors.value }; delete next[day];`.
- Drop `BLUR_FIELDS` in step 2; it is unused.
- T2 combines two requirements (R4 and R7); fine, but keep the assertions separate so a failure is readable.

## Decision

Approved: development can start.
