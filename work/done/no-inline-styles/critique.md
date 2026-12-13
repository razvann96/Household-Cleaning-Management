---
task: no-inline-styles
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: no-inline-styles, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1: Steps 1–2, C1; R2: Step 3, C2, C4; R3: Step 4, C3 plus the lint command |
| One logical increment; existing behavior keeps working | pass | presentation and lint config only; no spec refers to `pa-0` or `list-style` |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 8 files, about 20 lines, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | no new automated test is justified (TEST-3: CSS text and lint config have no behavior to assert); C1–C3 are one-line commands |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 130 lines; snippets are the CSS rule and the lint entry only |
| Follows `docs/standards/` (rule IDs) | pass | VUE-9, JS-10 (rule goes in `app/project-rules`, after oxlint and prettier) |
| Consistent with `docs/ARCHITECTURE.md` | pass | no component or data change |
| No over-engineering | pass | one class, one rule, default options |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | `.plain-list` unlayered beats Vuetify's layered rules (checked: `@layer vuetify-utilities`, `vuetify-core` in `vuetify/dist/vuetify.css`); `no-static-inline-styles.js` exists in eslint-plugin-vue 10.11.1 |
| Risks identified | pass | padding specificity and `--stdin-filename` outside `files` both covered |

Verified in the code: the six `style="list-style: none"` lists are at the lines the plan gives (RoomChores 42–46 is a multi-line `<ul>`); `main.js` imports `./plugins/vuetify` before `./router`; `src/styles/` does not exist yet; no `:style` binding exists.

## Required changes

None.

## Suggestions

- C4 mixes "e2e journey and the start command": the manual check needs only the start command (with the emulators) and a signed-in member with rooms and chores; say which seed or steps give non-empty lists on all five screens, so the check is repeatable (TEST-8 spirit).
- C3: on Windows, run it from Git Bash (`printf` and the pipe); PowerShell would need a different form.

## Decision

Approved: development can start.
