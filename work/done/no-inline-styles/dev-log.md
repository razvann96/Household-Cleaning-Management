---
task: no-inline-styles
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: no-inline-styles

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1. The stylesheet" and "2. Import it"

- Commit: `d0da81e` feat(web): add a global plain-list utility class
- Changes: `web/src/styles/utilities.css`: new, the `.plain-list` rule as in the plan; `web/src/main.js`: `import "./styles/utilities.css";` right after the `./plugins/vuetify` import, before `./router`
- Decisions: none
- Tests: C1: `npm --prefix web run build`, then `grep -l "\.plain-list" web/dist/assets/*.css` finds `index-*.css`
- Review focus: import order (after Vuetify, scope constraint); the rule is unlayered, so it needs no `!important`
- Deviation from the plan: steps 1 and 2 share one commit, so the stylesheet is never committed unused (GIT-3); no impact

## Increment 2: plan step "3. Replace the inline styles"

- Commit: `8813731` refactor(web): replace inline list styles with the plain-list class
- Changes: `RoomCheckoffDialog.vue`: `class="plain-list mb-4"`; `RoomChores.vue`: the multi-line `<ul>` collapses to one line (prettier); `ChoresView.vue`, `HistoryView.vue`, `TodayView.vue` (two lists): `class="plain-list"`; `v-if` attributes kept
- Decisions: none
- Tests: C2: `grep -rn 'style="' web/src` prints nothing; T*: 434 unit tests pass
- Review focus: no `pa-0` left on the six lists, every other attribute unchanged
- Deviation from the plan: none

## Increment 3: plan step "4. The lint rule"

- Commit: `f1d29c8` chore(web): forbid static inline styles in lint
- Changes: `web/eslint.config.js`: `"vue/no-static-inline-styles": "error"` with its comment, in the `app/project-rules` block
- Decisions: none
- Tests: C3 (from Git Bash, in `web/`): the probe reports `` `style` attributes are forbidden  vue/no-static-inline-styles `` as an error, exit code 1 (it also reports `vue/multi-word-component-names` for the probe's name `Probe`, unrelated)
- Review focus: the rule sits in the last block, so oxlint and prettier configs cannot switch it off (JS-10)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| build: `npm --prefix web run build` | passes; built CSS contains `.plain-list` |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 257 passed, 0 failed; web 434 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| e2e: `npm --prefix web run test:e2e` | 1 passed |

## Notes for testing

- C4 (visual check) was not run in this phase: start the emulators, the API and the web app (`AGENTS.md`, start), sign in, create a room with at least one chore, check one chore off, then open Today, Chores, History, the room page and the room check-off dialog at 360px and desktop width; the lists should show no bullets and no left indent, as on `main`.
