---
task: web-layout-shell
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: web-layout-shell, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R10 each map to a step and a test (T1-T10); R3's 44px target and the 960px switch have only a manual check, which the plan states (jsdom has no layout) |
| One logical increment; existing behavior keeps working | pass | `HomeView` and its tests move to Settings with keys renamed; `http.spec.js` and `index.spec.js` run unchanged; the old language test is replaced because the header is gone (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | one new runtime dependency (`vuetify`; `vite-plugin-vuetify` is a dev tool; `@vuetify/v0` is its transitive dependency). About 250 production lines in 10 code files, as the plan says; with `vite.config.js`, `package.json` and six locale JSON files the count is higher, but the scope accepted "about 10-12" |
| Testable: essential tests mapped to requirements, commands given | pass | one to two tests per requirement, `it.each` for the four routes; commands from `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 183 lines; the plugin and navigation snippets are the critical parts |
| Follows `docs/standards/` (rule IDs) | pass | `VUE-1`, `VUE-4` (lazy routes), `VUE-5` (all text in locale files), `VUE-6` (checked by hand), `VUE-9`, `TEST-3/4/7` |
| Consistent with `docs/ARCHITECTURE.md` | pass | the web modules table lists `App.vue`, `router`, `views`, `components` and `i18n` rows that this task changes; task-doc-updates will update them (and add the Vuetify decision) |
| No over-engineering | pass | one shared `PlaceholderView`, one icon factory inside `AppNavigation`, no extra stores or options; the mobile top bar is the only addition beyond the scope and has a reason (see Suggestions) |
| Placeholders recorded, with what removes them | pass | TD-1 and TD-2; the removing tasks (`today-ui`, `rooms-chores-views`, `history-infinite-scroll`, `member-settings-ui`) exist in `docs/ROADMAP.md` |
| Snippets correct and secure | pass | read against Vuetify 4.3.6 (installed in a scratch folder): `linkProps` sets `aria-current="page"` from `isActive` (non-exact, so `/` is not active at `/rooms` with these flat routes); `display.mobileBreakpoint` accepts a number; the default is `'lg'` (1145px), so the plan's override is needed. `vite-plugin-vuetify` 2.1.3 has `vite >=5` as peer, so Vite 8 installs without a conflict. No user input reaches the templates unescaped |
| Risks identified | pass | plugin on Vite 8, extra jsdom stubs, bold on `v-list-item` title, the mobile top bar |

## Required changes

None.

## Suggestions

- Step 1 / file 3: `server.deps.inline` must sit under `test` (`test: { server: { deps: { inline: ["vuetify"] } } }`) in `vitest.config.js`. A top-level `server` is Vite's dev server and is ignored by Vitest. Write the nesting in the plan or in the code comment so development does not lose time on it.
- Risks, first bullet: "stop and return to scoping" and "the fallback is manual component imports" say two different things. Since the peer range already allows Vite 8, the most likely failure is a build error; decide one path (manual imports in `plugins/vuetify.js` need no scope change) and say it.
- Scope says the switcher goes "into the navigation"; on mobile the plan puts it in a new top bar with the app name. R7 still holds at both widths, but tell the user at the handoff, because it is a visible choice. The top bar also adds a layout offset (`v-app-bar` plus `v-bottom-navigation`): check in the manual run that content is not hidden behind either bar.
- Size section: say plainly that the 10-file figure counts code files only, and list `package.json`, `vite.config.js` and the six locale files next to it, so the review in the next phase compares like with like.

## Decision

approved: development can start.
