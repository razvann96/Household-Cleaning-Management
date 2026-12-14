---
task: chores-fixed-rule-form
artifact: review
round: 1
plan_version: 1
reviewed_commit: 2f3a7ca    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: chores-fixed-rule-form, round 1

## Reviewed

- `git diff main...2f3a7ca`: 16 files, +1009 / -39 lines (production: 7 files, 378 changed lines)
- build: built; test: web 468 passed, 0 failed (61 files), API 257 passed, 0 failed; lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `ab115be` | 1. `fixedRule.js` (+ row keys of step 6) | conforms; parser as planned, strict on every other part, duplicate keys and weekdays; `t(key, named, plural)` checked by T2 in both locales; moving the row keys here is justified |
| 2 | `00013cf` | 2. `choreForm.js` | conforms; `checkFixed` split out (JS-4); the canonical diff compares `recurrenceOf(form)` with `recurrenceOf(toForm(chore))`, T6 covers order, `INTERVAL=1`, a changed weekday, elastic → fixed and locked |
| 3 | `1f9902e` | 3. `ChoreRepeatFields.vue`, 4. `ChoreFormDialog.vue` (+ form keys) | conforms; one commit justified (GIT-3, the prop rename breaks the dialog alone); 44 px targets and `flex-wrap h-auto`, no inline styles (VUE-6); sizes 140 and 194 lines (VUE-1); see F2 |
| 4 | `7f085dc` | 5. `ChoreRow.vue` | conforms; closes TD-rooms-chores-views-3 |
| 5 | `cd10b7c` | fix before review: `apiFieldErrors` for a locked rule | justified: an error mapped to hidden fields would also hide the general message; covered by T7 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/fixedRule.js:106`, `web/src/components/ChoreRepeatFields.vue:29` | "Last day" is the literal `-1` here, while `choreForm.js:15` names it `LAST_DAY` | JS-1 | Optional: export one `LAST_DAY` from `fixedRule.js` and use it in the three places |
| F2 | nit | `web/src/choreForm.js:50` | Editing a stored weekly rule and switching to Monthly shows an empty day (a monthly rule switched to Weekly shows no weekday); the check catches it, as planned, but the user must pick again | — | Optional: fill the other mode's fields from `defaultFixed(today)` when the stored rule has none |

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; TD-rooms-chores-views-3 closed)
- Accepted as debt in this review: none; F1 and F2 are nits, accepted without change
- Budget: 378 production lines against ~300; the overrun was accepted by the user on 2026-12-13 (`dev-log.md`)

## Decision

approved: continue with task-testing.
