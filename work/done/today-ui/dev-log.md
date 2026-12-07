---
task: today-ui
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: today-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Store `web/src/stores/plan.js`"

- Commit: `29598be` feat(web): add the daily plan store
- Changes: `web/src/stores/plan.js`: `usePlanStore` with `plan`, `state`, `errorStatus`, `load`, `complete`, `undo`, `isPending`; private `fetchPlan` (the `latest` guard), `refresh`, `drop`, `pending`
- Decisions: one `householdPath()` helper builds both the plan and the completions paths; `pending` and `refresh` are not exported (only the store uses them); `errorStatus` kept for parity with `chores.js` and checked by T1 (critique suggestion)
- Tests: `stores/__tests__/plan.spec.js`: T1 (two tests: load and its failure status; no household → error, no request), T2 (second tap while the POST runs: no POST, `null`), T3 (older refresh answered last does not overwrite the newer plan), T4 (a pending chore survives another chore's refresh and its own 500)
- Review focus: `complete`: `drop` then the un-awaited `refresh()` (which bumps `latest` synchronously); the 409 path refreshes and rethrows; `undo` rethrows non-404 errors before refreshing
- Deviation from the plan: none

## Increment 2: plan step "2. Component `web/src/components/PlanRow.vue`"

- Commit: `9d4f501` feat(web): add the plan row with its Done button
- Changes: `web/src/components/PlanRow.vue`: title, due chip, Done button (44 px, disabled and loading while pending, `doneLabel` as its name), room · minutes line
- Decisions: none
- Tests: none of its own; the page tests T5, T7, T11 cover it (plan's Tests section)
- Review focus: the `aria-label` contains the visible text "Done"/"Gata"
- Deviation from the plan: none

## Increment 3: plan step "5. Texts `locales/today/{ro,en}.json`"

- Commit: `39ed560` feat(web): add the Today page texts in Romanian and English
- Changes: `web/src/i18n/locales/today/en.json`, `ro.json`: the 13 keys of the plan's table
- Decisions: none
- Tests: T12 (existing `locales.spec.js`) picks the new `today` folder up through its glob and passes
- Review focus: Romanian wording
- Deviation from the plan: committed before steps 3 and 4: the page tests read these files

## Increment 4: plan steps "3. Page `web/src/views/TodayView.vue`" and "4. Router"

- Commit: `ac3388d` feat(web): show today's plan with one-tap Done and Undo
- Changes: `web/src/views/TodayView.vue`: loading, error with Retry, empty, summary, message, planned rows, collapsed later section, Undo snackbar; `web/src/router/index.js`: `today` → lazy `TodayView`, `titleKey` dropped, placeholder comment names History only; `web/src/views/PlaceholderView.vue`: its `TODO(TD-web-layout-shell-1)` comment names History only
- Decisions: `chores`/`later`/`empty` computed with `?? []` so the template never reads a null plan; the snackbar text reads `done?.chore.title` because the snackbar is mounted before the first Done
- Tests: `views/__tests__/TodayView.spec.js`, mounted through the real `routes` with a `RouterView` host, so `/` renders what the app renders: T5 (no coming-soon text, summary, 2 rows with title, room, minutes, due text, Done named `Gata: <title>`), T6 (3 later titles absent until the panel opens; no panel without later chores), T7 (one POST with `{ status: "done" }`, row leaves, second GET, snackbar text, Undo DELETE path, third GET), T8 (500: row stays, `error.complete`, no GET; 409: `alreadyDone`, second GET), T9 (Undo 500: `error.undo`, no refresh; Undo 404: no message, refresh), T10 (load error + Retry loads rows; empty plan shows `today.empty`), T11 (English summary, Done label, later header)
- Review focus: the snackbar outside the state branches and its `:key` remount; `onUndo` closes the snackbar before the DELETE, so after a failed Undo `error.undo` says "Try again" with no Undo button left (as the plan specifies); the later panel stays lazy (T6 confirms, so no fallback was needed)
- Deviation from the plan: steps 3 and 4 in one commit, because the page tests mount through the route table (the plan's Tests section) and the route cannot point to a page that does not exist yet. `PlaceholderView.vue` (not in the plan's file list) gets a one-line comment change so its TODO no longer names Today; no behaviour change

## Increment 5: plan step "3. Page", message on an empty plan

- Commit: `ca451f8` fix(web): keep the Today message visible when the plan is empty
- Changes: `web/src/views/TodayView.vue`: the `v-alert` moves out of the content branch, above both the empty state and the content; `:icon="false"`; `web/src/views/__tests__/TodayView.spec.js`: one test added
- Decisions: `:icon="false"` on the alert: the app configures no icon font, so Vuetify's type icon would render an empty slot; the text and the colour carry the meaning (the existing `ChoreMoreOptions` panel chevron is left as it is, so the later panel matches it)
- Tests: new "shows the Undo error with the empty text after the last chore was checked off" (one-chore plan, Done, Undo 500: `today.empty` and `error.undo` both show); fails on the increment 4 view, passes now
- Review focus: the alert now sits above the summary instead of below it
- Deviation from the plan: the plan put the message inside the content; with a one-chore plan, a failed Undo (or a 409 whose refresh returns an empty plan) left `message` set but unrendered, so R7/R8 failed silently. Size after this fix: 317 changed production code lines in 5 code files (plan estimate ~290; the store is 117 lines against ~85), plus 38 JSON lines: slightly over the "about 300" budget

## Commands

| Command | Result |
| --- | --- |
| build: `npm --prefix web run build` | built (the existing chunk-size warning only) |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 143 passed, 0 failed; web 150 passed, 0 failed (21 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |

## Notes for testing

- Start the emulators, the API and the web app (`README.md`), sign in as the seeded demo user; `/` shows Today.
- Manual checks from the plan: at 360 px and desktop width the rows fit and Done and Undo are at least 44 px high; the snackbar closes after about 8 s and pauses while hovered; a second Done while it is open restarts its timer; Done then Undo puts the chore back.
- A failed refresh after a write shows nothing and keeps the locally trimmed plan (accepted in the plan's Risks).
