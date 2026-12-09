---
task: e2e-smoke
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: e2e-smoke, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 Step 1–2 (`emulators:exec` + `webServer`); R2–R5 Step 3 / T1–T4; R6 explicit env, no `--import`/`--export-on-exit`; R7 Step 4 + existing `e2e/**` exclude in `vitest.config.js`; R8 deferred to phase 8 as the scope says |
| One logical increment; existing behavior keeps working | pass | tooling and one spec only; no production code |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 0 production lines; ~130 lines of config/test in 5 files; one dev tool, no runtime dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one journey test, T1–T5 mapped; commands and manual port/R6 checks listed |
| Concise: under about 200 lines, snippets only for critical parts | pass | 141 lines; only the `webServer` config and script are shown |
| Follows `docs/standards/` (rule IDs) | pass | TEST-1 (amended in 3abb827), TEST-4/5/6, GIT-4, SEC-10, JS-10 |
| Consistent with `docs/ARCHITECTURE.md` | pass | emulator project `demo-household-cleaning`, ports from `firebase.json`, Vite proxy `/api` → 3000 |
| No over-engineering | pass | one spec, one Chromium project, no fixtures/page objects, no app test hooks |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | see verification below |
| Risks identified | pass | popup markup, Windows quoting/process kill, template chores in the plan, cold Vite |

Verified against the code:

| Plan claim | Evidence |
| --- | --- |
| Popup IDs `#add-account-button`, `#email-input`, `#display-name-input`, `#sign-in` | `api/node_modules/firebase-tools/lib/emulator/auth/widget_ui.js` |
| `template-studio` → 4 rooms, "Garsonieră" | `OnboardingView.vue` `template-${id}`; `catalog.json` `studio` has 4 rooms; `catalog/ro.json` |
| Room cards `a[href^="/rooms/"]` | `RoomsView.vue:63` `v-card :to` |
| Chore dialog test IDs; inputs wrapped by Vuetify | `ChoreFormDialog.vue`, `ChoreRepeatFields.vue` (`chore-days` shown in elastic mode), `ChoreMoreOptions.vue` `chore-importance-${level}` |
| Due day empty = today | `rooms/ro.json` `dueEmptyNew` |
| `Gata: {title}`, `{title}: gata`, `room-open` in the loaded branch before the empty state | `today/ro.json`, `PlanRow.vue:39`, `TodayView.vue:141` |
| Chore stays visible | `plan.js`: priority `(late+1)/period × importance` ≤ 3 for not-late chores, so 1 day × importance 3 is top tier; ties go to the shortest; greedy packing keeps a 1-minute chore in `chores` |
| API runs without `.env` and credentials | `server.js`/`config.js` read only `process.env`; `firestore.js` `initializeApp({ projectId })`; empty `GOOGLE_APPLICATION_CREDENTIALS` is falsy |
| Web emulator hooks only in DEV | `web/src/firebase.js`; `firebaseOptions` reads only the three overridden keys |

## Required changes

None.

## Suggestions

- Step 5 / Tests: `emulator-data/` is in the root `.gitignore`, so `git status --short emulator-data` never shows a change; rely on the folder's timestamps (or a file listing with modification times) before and after the run.
- Step 2: if `cwd: "../api"` turns out not to be resolved against the config directory, it still works (the child runs in `web/`), but `path.resolve(import.meta.dirname, "../api")` makes it explicit.
- Step 3: a run just before midnight (Europe/Bucharest) could split "today" between check-off and reload; not worth handling, but name it in `dev-log.md` if a flaky failure appears.

## Decision

Approved: development can start.
