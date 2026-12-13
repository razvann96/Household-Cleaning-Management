---
task: romanian-plurals
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: romanian-plurals, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 T1; R2 T2; R3 T1, T4; R4 T2, T4; R5 T3 and existing English specs |
| One logical increment; existing behavior keeps working | pass | only Romanian values change; keys and English files untouched (`locales.spec.js` holds) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 3 production files, about 25 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1–T4 mapped; commands from `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 129 lines; one snippet (the rule) |
| Follows `docs/standards/` (rule IDs) | pass | JS-4, JS-5, JS-8, TEST-4, TEST-6 cited and fit |
| Consistent with `docs/ARCHITECTURE.md` | pass | stays in `web/src/i18n`; same CLDR source as `api/src/digest/digest.js` |
| No over-engineering | pass | one private function and a lookup table; no export, no option |
| Placeholders recorded, with what removes them | pass | none needed; closes TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3 |
| Snippets correct and secure | pass | verified in `@intlify/core-base` 11.4.25 (`core-base.mjs:1402-1408`): rule chosen by `pluralRules[locale]`, called `(pluralIndex, messages.length, pluralDefault)`; composer forwards `options.pluralRules` (`vue-i18n.mjs:445`); `Intl.PluralRules("ro")` in Node gives the values the plan lists |
| Risks identified | pass | form-count convention, `Intl` support, locale resolution |

## Required changes

None.

## Suggestions

- The zero test can read `choicesLength === 4 && count === 0`, which states the convention directly instead of going through `forms[0] === "zero"`.
- T4 needs room fixtures with 20 appliances and 20 chores with `due: "overdue"`; build them with `Array.from` rather than literal lists.

## Decision

Approved: development can start.
