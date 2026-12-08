---
task: chores-multi-sort
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: chores-multi-sort

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. `choreSort.js`"

- Commit: `292be84` feat(chores): add the multi-criteria chore sort and its URL format
- Changes: `web/src/choreSort.js`: `SORT_KEYS`, `DEFAULT_SORT`, `sortChores`, `parseSort`, `formatSort`, as in the plan's snippet
- Decisions: `parseSort` reads `String(text ?? "")`, so `null`, `undefined` and an array whose first entry is `null` all fall back to the default; the default is returned as a fresh copy, so a caller can never change `DEFAULT_SORT`
- Tests: T1 (importance ↓ then minutes ↑; input unchanged, compared with a `structuredClone`), T2 (never-due last for due ↑ and ↓; two equal chores in title order in both directions), T3 (`ro`: "Baie" before "Bucătărie"), T4 split in two: round trip `room,-minutes`, and the fallback for `"foo,due,-due"`, `""`, `undefined` plus an array (first entry used, unknown key dropped)
- Review focus: `compareBy` handles `null` before the `desc` flip (R4); the title tie-break is never flipped
- Deviation from the plan: T4's array case checks that the first entry is used (`["-importance,foo", "room"]` → Importance ↓), as the plan's `parseSort` text says, rather than "an array gives due ascending" in the Tests table; the two sentences of the plan disagreed and the behavior text wins

## Increment 2: plan step "2. `ChoreRow.vue`: prop `overview`" (with the page texts of step 6)

- Commit: `78b5248` feat(chores): add the overview row with importance and room link, and the page texts
- Changes: `web/src/components/ChoreRow.vue`: prop `overview`; `v-menu v-if="!overview"`; computed `importance` from `LEVEL_KEYS`; importance and a `RouterLink` to the room (`data-testid="chore-room"`) in the details line, each only when present; `web/src/i18n/locales/pages/{ro,en}.json`: `pages.chores.*` as in step 6
- Decisions: `RouterLink` is imported from `vue-router` (critique suggestion 2), so `ChoreRow.spec.js`, which mounts without a router, logs no "Failed to resolve component" warning; the page texts went in with this step because the row is the first code that uses one (`pages.chores.importance`)
- Tests: none new (the plan covers `overview` through T5); `ChoreRow.spec.js` runs unchanged and passes
- Review focus: the default `overview: false` keeps the Room page's row identical (menu, no importance, no link); the room link is inline text in the details line, as planned, so its touch target is under VUE-6's 44 px
- Deviation from the plan: step 6 (translations) is split over increments 2 and 5 (`pages.*` here, `nav.chores` with the navigation), so each commit carries the texts it uses; no change to the texts themselves

## Increment 3: plan step "3. `ChoreSortBuilder.vue`"

- Commit: `68f7b40` feat(chores): add the sort criteria builder
- Changes: `web/src/components/ChoreSortBuilder.vue`: `defineModel` array; `toggle`, `remove`, `add` assign new arrays; `free` computed; group with `role="group"` and `aria-labelledby` (id from Vue's `useId`); toggle, remove (×) and Add (`v-menu`) buttons with the planned `data-testid`s and translated `aria-label`s
- Decisions: the caption id comes from `useId()` (Vue 3.5) so two builders on one page would not clash; the "+" before "Add criterion" is an `aria-hidden` glyph, so the accessible name is only the translated text; Add is disabled when every key is in use; the remove button has a comment on why it is disabled for the last criterion
- Tests: none new (the plan covers the builder through T6 and T7)
- Review focus: no mutation of the model (JS-8); 44 px targets (`min-height`/`width`/`height` 44, `min-height="44"` on the menu items)
- Deviation from the plan: the file is 108 lines, above the plan's ~95, because Prettier wraps the long `aria-label` bindings. Impact: the task ends at 322 changed production lines, against the budget's "about 300" (see Commands); the user is asked to accept it or to have about 20 lines trimmed

## Increment 4: plan step "4. `ChoresView.vue`"

- Commit: `70c70b0` feat(chores): add the all chores page with the sort in the URL
- Changes: `web/src/views/ChoresView.vue`: the plan's script (criteria computed from `route.query.sort`, `router.replace` in `setCriteria`, `load()` on mount) and the four branches (loading, error with `reasonOfStatus` and Retry, empty, loaded); `web/src/views/__tests__/ChoresView.spec.js`: new
- Decisions: the test mounts the view with a memory-history router built from the real `routes` (as `RoomView.spec.js`); the Add menu is teleported, so its item is found in `document.body`
- Tests: T5 (three chores in two rooms, each once; title, due badge, minutes, "Importance: Low", room link `href="/rooms/k"`, no `chore-actions`), T6 (`?sort=room,-minutes`: toggles "1. Room ↑", "2. Duration ↓", rows b, c, a), T7 (add Importance, flip it: toggles "1. Due date ↑", "2. Importance ↓", rows b, a, c, query `due,-importance`, `replace` called twice, `push` never), T8 split in two (500 → error text, server reason, Retry loads the rows; empty list → empty text, no rows)
- Review focus: T7 awaits the promise `router.replace` returns before it checks, because a navigation can wait for a lazy route component (a dynamic import), which `flushPromises` alone does not cover; without it the test reads the old route
- Deviation from the plan: none

## Increment 5: plan steps "5. Route and navigation" and "6. Translations" (`nav.chores`)

- Commit: `3076b18` feat(chores): route the all chores page and add it to the navigation
- Changes: `web/src/router/index.js`: lazy `/chores` route (`chores`, `requiresAuth`) after `room`; `web/src/components/AppNavigation.vue`: the list item after Rooms and the scoped `min-width: 0` rule for bottom-navigation buttons; `web/src/i18n/locales/nav/{ro,en}.json`: `nav.chores` "Treburi" / "Chores"; `web/src/__tests__/App.spec.js`: updated (T9)
- Decisions: the existing "marks only the current page's link" test became an `it.each` over `/rooms` and `/chores`, so the Rooms case is kept and Chores is added
- Tests: T9, changed because R2 adds a navigation item (TEST-7): four link-count checks from 4 to 5 (sidebar, bottom nav, not-found page and the profile-error test, the last one per critique suggestion 1), "four links" → "five links" in two test names, `nav.chores` after `nav.rooms` in the three label lists (two in the language-switch test, one in the profile-language test), `/chores` in the active-link `it.each` and in the page-title `it.each` (all requests fail there, so the title shows in the error state)
- Review focus: the CSS selector `.v-bottom-navigation .v-bottom-navigation__content > .nav-link` must beat Vuetify's `min-width: 80px` rule; the scope attribute is on the `v-btn` root
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test (web): `npm --prefix web run test:unit -- --run` | 234 passed, 0 failed (30 files) |
| test (API): `npm --prefix api test` | not run: no API file changed (plan) |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; only the existing chunk-size warning |

Size: 10 production files, 321 added and 1 removed lines (`git diff --stat main...HEAD`, without tests and task files), a little above the plan's ~300, mostly from Prettier wrapping in the builder. No new dependency.

## Notes for testing

- Start the API and the web app with the start commands (emulators for local data); sign in, pick a household with chores in at least two rooms and open Chores (Treburi) in the navigation.
- Not checked by hand yet (plan's manual check): at 360 px the five bottom-navigation items fit on one row with no horizontal scroll; at 1280 px the sidebar shows five items; in the builder the controls wrap and are 44 px high; back and forward after a reload keep the sort.
- Try `/chores?sort=foo,-due,due` (→ Due date ↓ only) and `/chores?sort=` (→ Due date ↑).
- The page is read-only: the room name links to the Room page, where chores are edited.
