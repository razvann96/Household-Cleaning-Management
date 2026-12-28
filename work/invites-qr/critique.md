---
task: invites-qr
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: invites-qr, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R7 map to the steps and T1-T3; R5 holds through `:key="created.id"` in `InviteLinks.vue` (verified) |
| One logical increment; existing behavior keeps working | pass | Copy, Share and message are untouched; T4 reruns the existing tests with the mock |
| Within the increment budget (files, lines, dependencies) | pass | 3 production files plus `package.json`; about 45 lines; one runtime dependency |
| Testable: essential tests mapped to requirements, commands given | pass | T1-T3 are new, T5 is the existing `locales.spec.js` parity test (exists); the manual scan check covers what jsdom cannot |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 130 lines; the snippets are the critical part |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5 (texts via i18n), VUE-6 (44 px button), TEST-3, TEST-5 (qrcode mocked) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D236 is the last decision, so D237 is the next free number |
| No over-engineering | pass | no wrapper or composable; fallback import only as a risk mitigation |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | data URL only as `img` `src`, no `v-html`; `catch {}` is valid; a detached anchor click downloads in current browsers |
| Risks identified | pass | Vite browser build of `qrcode`, bundle size, URL length |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| - | - | none | - |

## Suggestions

- Step 1: the other dependencies in `web/package.json` use caret ranges; `--save-exact` is a deliberate deviation for a pinned scope choice, fine, but note it in `dev-log.md`.
- T1 should set up the `post` mock so the second Create returns a different `id` and `url`; otherwise `:key` does not change and the component does not remount.

## Decision

approved: development can start.
