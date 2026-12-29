---
task: onboarding-tick-list
artifact: dev-log
plan_version: 2
round: 2
status: done
---

# Development log: onboarding-tick-list

## Increment 1: plan step "1. The helper"

- Commit: `623efa8` feat(onboarding-tick-list): add the tick tree helper
- Changes: `web/src/onboardingTree.js`: `buildTree`, `allIds`, `excludeOf` (as in the plan), `countKept`; `web/src/__tests__/onboardingTree.spec.js`: T1 to T3
- Decisions: `countKept` takes the `exclude` object (or null) as the plan says
- Tests: T1 literal ID parity for the house template (imports only `catalog.json` and `templates.js`; Vitest accepted the paths outside `web/`); T2 `excludeOf` cases incl. classic partial parents; T3 `countKept`
- Review focus: `excludeOf` with the classic strategy (a partly ticked parent missing from the selection)
- Deviation from the plan: none

## Increment 2: plan steps "2. The component" and "4. Strings"

- Commit: `77f6df0` feat(onboarding-tick-list): add the tick list panel and its strings
- Changes: `web/src/components/OnboardingTickList.vue`: panel with load, Retry, treeview, count, one `change` emit; `onboarding/en.json`, `ro.json`: `onboarding.customise.*`; `OnboardingTickList.spec.js`: T4 to T6
- Decisions: the tree is a `computed` over the loaded template document, so titles follow a language switch; `v-expansion-panel-text` is `eager`, so the tree exists while the panel is collapsed (needed to emit the count and for tests); the count is computed from the same `exclude` as the emit
- Tests: T4 tree of 11 rooms ticked, RO and EN names and count; T5 error with reason, Retry loads; T6 selection cleared gives `rooms: 0`
- Review focus: the load counter (stale answers), the immediate `watch` emitting `{ exclude: null, rooms: null }` while loading or failed
- Deviation from the plan: strings (plan step 4) are committed with the component that uses them, so each commit passes lint and the locale tests

## Increment 3: plan step "3. OnboardingView"

- Commit: `40d4f95` feat(onboarding-tick-list): send the unticked items as exclude
- Changes: `OnboardingView.vue`: mounts the panel with `:key="selected"`, `tick` state, `noRoom` disables Create and shows the hint, `submit` adds `exclude`; `OnboardingView.spec.js`: `get` mocked by path, T7 to T11
- Decisions: R9 only a comment, no code
- Tests: T7 body has rooms and chores, count drops; T8 no `exclude` when nothing unticked or the load fails; T9 Create disabled and hint; T10 remount ticks all again, three template loads; T11 400 with `fields.exclude` shows the create message
- Review focus: `choose()` resets `tick` so a stale `rooms: 0` cannot disable Create for the next template
- Deviation from the plan: the browser check of the real `classic` values was not done (tests set the treeview's `selected` directly); see notes for testing

## Increment 4: finding F1 (review round 1)

- Commit: `64005bc` fix(onboarding-tick-list): keep the ticks when the selected template is clicked again
- Changes: `OnboardingView.vue`: `choose()` resets `tick` only when the ID differs from `selected`; `OnboardingView.spec.js`: new test for F1
- Decisions: the reset stays for a different template (the old `rooms: 0` must not disable Create before the new panel reports); the same card keeps its panel and state
- Tests: untick a room, click the same card, the count stays at 2 rooms and Create posts the `exclude`
- Review focus: `choose()` order of the guard and the assignment
- Deviation from the plan: none
- F2 (nit): not changed, no change required

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 563 passed, 0 failed |
| build: `npm --prefix web run build` | success |
| lint: `npm --prefix web run lint` | no problems |

## Notes for testing

- Start the API and web app (`start` in AGENTS.md), sign in, pick a template and open "Customise".
- Check by hand: untick a whole room, an appliance, single chores; untick every child of a room (the room should then show unticked and be excluded); untick everything (Create disabled, hint); switch template and back (all ticked again); the count in the panel title matches the created household.
