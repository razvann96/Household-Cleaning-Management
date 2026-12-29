---
task: onboarding-tick-list
artifact: pr
branch: onboarding-tick-list
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/94
---

# feat(onboarding-tick-list): untick rooms, appliances and chores on the onboarding page

## Summary

After choosing a home template, the user can open a collapsed "Customise" panel, untick the rooms, appliances and chores they do not want and create the household without them. This is the web half of roadmap item 22; the API half (`exclude` on `POST /api/households`) shipped earlier as `onboarding-exclusions`.

## Changes

- `web/src/onboardingTree.js`: pure helper (`buildTree`, `allIds`, `excludeOf`, `countKept`) that builds room and chore IDs the way the API does and turns the unticked items into `exclude`.
- `web/src/components/OnboardingTickList.vue`: the panel; loads `GET /api/catalog/templates/:id`, shows a `v-treeview` with a running "X rooms, Y chores" count, a translated error with Retry.
- `web/src/views/OnboardingView.vue`: mounts the panel under the name field, sends `exclude` only when something is unticked, disables Create (with a hint) when no room is ticked, resets the ticks when another template is picked.
- `web/src/i18n/locales/onboarding/en.json`, `ro.json`: `onboarding.customise.*` strings.
- Tests: helper (including ID parity with the API's template data), panel and view specs.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix web run test:unit -- --run
```

Manual: start the API and the web app, sign in, pick the house template, open "Customise", untick a room, single chores and appliances, then Create. Untick every room (Create is disabled), switch template and back (all ticked again). Verified in a headless browser: see `test-report.md` (E1 to E9).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None
