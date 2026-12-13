---
task: history-filters-ui
artifact: dev-log
plan_version: 2
round: 3                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: history-filters-ui

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Store: one filter for every page"

- Commit: `fa7eece` feat(history): send one filter with every history page
- Changes: `web/src/stores/history.js`: `FILTER_KEYS`, exported `filterOf(query)`, `filter` state, `pagePath(householdId, after)`, `load(wanted = null)`; `loadMore()` uses the stored filter; `web/src/stores/__tests__/history.spec.js`: two tests
- Decisions: `load()` sets `filter` before the household check, so a load without a household still records the wanted filter (it fails anyway)
- Tests: T1, filter `uid = "u 1"` encoded on the first page (`?uid=u%201`) and with the cursor (`?uid=u%201&after=c%2F1`); `filterOf` keeps `roomId` over `choreId`, skips an array `uid`, gives `null` for an empty value
- Review focus: the unfiltered paths are byte-identical to before (the existing tests check `…/completions` and `…?after=a%2Fb%3D`); the value is encoded (SEC-9)
- Deviation from the plan: `FILTER_KEYS` is not exported: no other file uses it (JS-6); no impact

## Increment 2: plan step "5. Texts" (with the icon of step 4)

- Commit: `85a8958` feat(history): add the filter texts and the history icon
- Changes: `web/src/i18n/locales/history/en.json`, `ro.json`: `history.filter.*` (8 keys, the plan's texts); `web/src/icons.js`: `mdiHistory` as `UI_ICONS.history`
- Decisions: none
- Tests: T8 (existing locale key parity) passes
- Review focus: Romanian wording
- Deviation from the plan: done before steps 2–4 so that each later commit has its texts; the icon moved here from step 4 for the same reason; no impact

## Increment 3: plan steps "2. HistoryView" and "3. HistoryFilters component"

- Commit: `ca52fde` feat(history): filter the history by room, person or chore from the URL
- Changes: `web/src/components/HistoryFilters.vue` (new): room and person `v-select`s (clearable, `withCurrent` for an unknown value, `noName` for a member without a name), chore chip with the title from the chores store, else the first loaded completion's copy, else "a chore"; loads rooms and members on mount; `web/src/views/HistoryView.vue`: filter computed from `route.query` via `filterOf`, one immediate watch on the filter string with the `route.name` guard, `applyFilter` with `router.replace`, Retry with the filter, filtered-empty text, `HistoryFilters` above the state chain; `TODO(TD-history-infinite-scroll-1)` removed; `web/src/views/__tests__/HistoryView.spec.js`: mount helper with a memory router, path-aware `answer()`, filter tests
- Decisions: `hide-details` on both selects (no hint or message row under them); the chip's close button gets `min-width`/`min-height: 44px` through `:deep(.v-chip__close)` (VUE-6); the selects use `flex: 1 1 12rem; min-width: 12rem`, meant to stack at 360 px. Both layout points are unverified: jsdom has no layout, and no browser check was run
- Tests: T2, picking Kitchen calls `router.replace` once, the query is `{ roomId: "k" }`, first-page requests are exactly `[FIRST, FIRST?roomId=k]`; T3, opened at `?roomId=k`: one request with `roomId`, the select shows Kitchen; picking Ana gives `{ uid: "u1" }`, empties the room select, requests `?uid=u1`; T4, at `?roomId=k` the end requests `?roomId=k&after=cursor-1` (`pageRequests(search)` takes the filter prefix); T5, at `?choreId=a` the chip reads "Chore: Chore a", closing it empties the query, requests `FIRST` and removes the chip; T6, at `?uid=u2` with no rows, the filter's empty text, not `history.empty`
- Review focus: the watch's `route.name` guard and the string source (no reload on an equal query); the filter bar stays mounted on loading and error, so a malformed ID's 400 can be cleared; `choreTitle` order; whether the chip's close target really reaches 44 px if the chip's own height clips it
- Deviation from the plan: steps 2 and 3 in one commit: the component is only reachable through the view and T2–T6 mount the view. Two test-helper changes the plan did not list: `openMenu` in the photo tests now takes the last `VMenu`s (the selects add their own menus before the row menus; same assertions), and a `change()` helper awaits the view's `router.replace` promise before flushing: observed, one `flushPromises()` after the emit left the route unchanged, awaiting the navigation fixed it

## Increment 4: plan step "4. Chore row menu and Room page"

- Commit: `482bdff` feat(rooms): open a chore's history from its row menu
- Changes: `web/src/components/ChoreRow.vue`: third menu item `chore-history` (`nav.history`, history icon, 44 px), emits `history`; `web/src/components/RoomChores.vue`: `openHistory(chore)` pushes `{ name: "history", query: { choreId } }`; `web/src/views/__tests__/RoomView.spec.js`: one test
- Decisions: none; ChoreRow stays router-free (the event goes to RoomChores)
- Tests: T7, ⋮ → History on the first chore row navigates to `history` with `{ choreId: "c1" }`
- Review focus: push, not replace (Back returns to the room, R6)
- Deviation from the plan: none

## Increment 5: finding F1 (review round 1): the chip's close target is clipped

- Commit: `22315fd` fix(history): make the chore chip 44px high so its close target is not clipped
- Changes: `web/src/components/HistoryFilters.vue`: `.chore-chip { --v-chip-height: 44px; }`; the comment now says why the chip itself is 44 px
- Decisions: the variable, not `size="x-large"`, so the chip's font and padding stay at the default size; Vuetify's chip CSS is in `@layer vuetify-components`, so the unlayered scoped rule wins over `.v-chip.v-chip--size-default` whatever the specificity
- Tests: none new (jsdom has no layout); existing chip test T5 passes
- Review focus: the 44 × 44 close button now fits inside a 44 px chip, so `overflow: hidden` no longer cuts it (the chip's `height` is `calc(var(--v-chip-height) + 0px)` at the default density); not checked in a browser
- Deviation from the plan: none

## Increment 6: finding F2 (review round 1): the selects' clear icons are 24 px

- Commit: `1399d63` fix(history): give the selects' clear icons a 44px target
- Changes: `web/src/components/HistoryFilters.vue`: `.filter :deep(.v-field__clearable .v-icon)` with `box-sizing: content-box; padding: 10px; margin-block: -10px` (the margin is removed in increment 9)
- Decisions: the click handler is on the `v-icon` (Vuetify `InputIcon`), not on `.v-field__clearable`, so the icon itself grows: 24 px glyph + 2 × 10 px padding = 44 px; the negative block margin keeps the 48 px comfortable field from growing; the inline padding widens the clear area by 20 px. `ChoreMoreOptions.vue:156` (same pattern) is outside this task and left as it is
- Tests: none new (jsdom has no layout)
- Review focus: the icon's hit area in a browser (not checked in development)
- Deviation from the plan: none

## Increment 7: finding F3 (review round 1): R8 has no test

- Commit: `d08f389` test(history): clearing the room select loads the whole history
- Changes: `web/src/views/__tests__/HistoryView.spec.js`: one test; T5's title now cites R7 only
- Decisions: none
- Tests: at `?roomId=k`, the room select emits `null` → query `{}`, the select is empty, first-page requests are exactly `[FIRST?roomId=k, FIRST]`
- Review focus: none
- Deviation from the plan: none

## Increment 8: finding F4 (review round 1): wrong requirement in a comment

- Commit: `87a02d1` docs(history): cite R4 for the filter kept in the URL
- Changes: `web/src/views/HistoryView.vue:17`: R2 → R4
- Decisions: none
- Tests: none
- Review focus: none
- Deviation from the plan: none

## Increment 9: finding F2 (review round 1), continued: the wrapper clips the enlarged icon

- Commit: `8fd6fcb` fix(history): keep the clear icon's 44px box inside its clipping wrapper
- Changes: `web/src/components/HistoryFilters.vue`: `margin-block: -10px` removed; the comment says why
- Decisions: found after increment 6: `.v-field__clearable` has `overflow: hidden`, so with the negative margin its height could follow the 24 px margin box and cut the 44 px target, the same shape as F1. Without the margin, the wrapper sizes to the full 44 px box; the select's field is `v-field--center-affix` (default for the filled variant: `align-items: center`, `padding-top: 0`) and 48 px high at the comfortable density, so the box is centred and the field does not grow
- Tests: none new (jsdom has no layout); HistoryView tests, lint and build pass
- Review focus: as increment 6; not checked in a browser
- Deviation from the plan: none

## Increment 10: finding F1 (test report round 1): the chip's close label is translated twice

- Commit: `22887eb` fix(history): pass the chip's close label as a message key
- Changes: `web/src/components/HistoryFilters.vue`: `close-label="history.filter.clearChore"` (a key, not `t(...)`), with a comment saying why; `web/src/views/__tests__/HistoryView.spec.js`: `mountHistory` takes a third argument, `appVuetify`, that gives Vuetify the app's i18n as `main.js` does; one test
- Decisions: the other specs keep Vuetify without the app's i18n (unchanged), so only the new test exercises the adapter
- Tests: at `?choreId=a` in Romanian with the app's Vuetify, the chip's `.v-chip__close` has `aria-label` "Arată tot istoricul" and `console.warn` is never called (intlify reports missing keys there)
- Review focus: no other Vuetify prop in this task takes translated text (`label` on `v-select` is not translated by Vuetify)
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | round 3: web 434 passed, 0 failed (API unchanged since round 1: 257 passed) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems (round 3) |
| build: `npm --prefix web run build` | built (round 3) |

Size (round 3): production code 240 added, 17 removed lines in 8 files (plan: about 170); within the 300-line budget. Checked: no other caller of `history.load()` (only `HistoryView`), and the only other `ChoreRow` parent, `ChoresView`, uses `overview`, which has no menu.

## Notes for testing

- `start` with the emulators; a household with at least two rooms, two members and a few completions.
- Open `/history?roomId=<id>`, reload (filter kept), pick a person (the room select clears, the URL has only `uid`), clear it, Back (leaves History).
- On a Room page, chore ⋮ → History opens `/history?choreId=<id>` with the chip; close the chip for the whole history; Back from History returns to the room.
- A hand-written `?roomId=bad id` shows the load error with the filter bar above it; clearing the select recovers.
- Check the bar at 360 px (not verified in development): the selects stack; the chip is 44 px high and its close button has a 44 px tap area (inspect `.v-chip__close`); each select's clear icon has a 44 × 44 tap area (inspect `.v-field__clearable .v-icon`).
