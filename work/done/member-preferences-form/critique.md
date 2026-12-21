---
task: member-preferences-form
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: member-preferences-form, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1: Steps 1–3 and the `wc -l`/`grep` check; R2: verbatim move, `section` kept in the view, T1/T2 with no test edited; R3: lint and build commands |
| One logical increment; existing behavior keeps working | pass | Move only. The spec has no `vm.`, `findComponent` or stubs, so it only sees the DOM, and the multi-root child keeps that DOM the same |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: component about 195 lines (about 20 script header and imports, 57 logic, 87 template, 23 style), view 283 → about 105. About 300 lines removed plus 195 added, in 2 files, no dependency. Over the ~300-line guideline only because moved lines count twice; the user accepted this on 2026-12-18 (scope, Impact) |
| Testable: essential tests mapped to requirements, commands given | pass | The existing spec covers every moved behavior, including the language-change case and the section order (line ~310). New tests are out of scope |
| Concise: under about 200 lines, snippets only for critical parts | pass | 105 lines; one 3-line snippet |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (split, PascalCase, `src/components/`), VUE-2 (reads the stores directly, local state stays local), VUE-5/VUE-6 unchanged |
| Consistent with `docs/ARCHITECTURE.md` | pass | Same pattern as `AwayPeriodSettings.vue` and `DigestSettings.vue`: a multi-root section that starts with its own `<h2>`, wrapped by the view's `<section data-testid>` |
| No over-engineering | pass | No props, emits or composable |
| Placeholders recorded, with what removes them | pass | None needed; TD-member-settings-ui-F1 is closed by task-doc-updates |
| Snippets correct and secure | pass | The line ranges match the code (32–88, 121–207, 261–282). The import order is alphabetical. The Step 3 `grep` is case-sensitive, so the new `MemberPreferencesForm` import does not match `memberPreferences` |
| Risks identified | pass | The `watch` reset, scoped CSS in a multi-root child, and wrapper spacing. Scoped styles still reach the Vuetify roots inside the child's own template |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| — | — | none | — |

## Suggestions

- If the component comes out a few lines over 200 after Prettier, drop the now-redundant blank lines rather than splitting it again; VUE-1 says "about".
- Keep `household` and `onMounted` in the view: the appearance and away `v-if`s and the system status still use them (the plan says so; this is a reminder for the import clean-up).

## Decision

Approved: development can start.
