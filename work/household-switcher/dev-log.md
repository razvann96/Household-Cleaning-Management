---
task: household-switcher
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: household-switcher

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan steps "1. Validation", "2. User store", "3. `me.js`"

- Commit: `baa2374` feat(api): store the current household in the profile
- Changes: `api/src/validation/users.js`: `checkHouseholdId` (string + `ID_PATTERN`), `currentHouseholdId` in `parsePatchMeBody`, new empty-body text; `api/src/db/users.js`: `toProfile` resolves `currentHouseholdId` by R4, `updateProfile` checks membership on its transaction snapshot and returns `null` / `{ notMember: true }` / `{ profile }`, `linkHouseholdInTransaction` also writes `currentHouseholdId`; `api/src/routes/me.js`: maps the new result to 404 / 403 / 200
- Decisions: none beyond the plan
- Tests: T3 (`me.test.js`): own household → 200 and GET returns it; `42`, `null`, `"../x"` → 400; a household outside `householdIds` (with a valid `locale` in the same body) → 403 and the document is unchanged. T4 (`me.test.js`): a stored choice not in `householdIds` resolves to the last ID. T6 (`households-write.test.js`): a member with current = SHARED creates a household; `GET /me` answers the new one and the stored field equals it (so the test does not pass on the fallback alone)
- Review focus: the 403 path writes nothing, not even the other fields of the same body; `toProfile` is shared by every profile answer (`PUT`, `PATCH`, `GET /me`, export, digest targets), which now carry `currentHouseholdId` whenever the profile has a household
- Deviation from the plan: steps 1–3 are one commit. `updateProfile`'s new result shape breaks `me.js` until step 3, and step 1 alone would accept an unchecked ID; one commit keeps every commit passing and safe (GIT-3)

## Increment 2: plan step "4. Household list"

- Commit: `8ec3a1a` feat(api): list the caller's households
- Changes: `api/src/db/households.js`: `listMemberHouseholds(uid, householdIds)` with one `getAll`, filtered on `exists` and `memberIds`, picks `id`, `name`, `role`; `api/src/routes/households.js`: `GET /` next to `POST /`, 404 without a profile
- Decisions: none
- Tests: T1 (`households.test.js`): a profile ordered [Cabin, deleted, Flat, Former] answers Cabin (owner) then Flat (member), in profile order, not name order. T2: the deleted ID and the household whose `memberIds` no longer lists the caller are absent; a user without a profile → 404
- Review focus: only IDs from the caller's own profile are read (SEC-5); `members[uid].role` is read only after the `memberIds` check
- Deviation from the plan: none

## Increment 3: plan step "5. Digest"

- Commit: `af42b27` feat(api): send the digest of the current household
- Changes: `api/src/digest/run.js`: `profile.currentHouseholdId` instead of `householdIds.at(-1)`
- Decisions: none
- Tests: T5 (`digest-run.test.js`): a member of two households whose stored current is the older one gets the older one's chore ("Vase"), not the newer one's ("Gunoi")
- Review focus: the existing membership check still runs on the resolved ID
- Deviation from the plan: none

## Increment 4: plan step "6. Web household store"

- Commit: `99e6bfb` feat(web): select the current household in the store
- Changes: `web/src/stores/household.js`: `chosenId` (from `GET /me`, cleared on a load error), `currentId` by R4, `households` + `loadHouseholds()`, `select(id)`; `create` sets the choice, `join` sets it only when it appended the ID
- Decisions: none
- Tests: T7 (`household.spec.js`): `currentId` stays A while the PATCH is pending and becomes B after it resolves; a rejected PATCH keeps B; a choice no longer in the list falls back to the newest
- Review focus: `select` takes the ID from the API's answer, not from its argument
- Deviation from the plan: none

## Increment 5: plan steps "7. `HouseholdSwitcher.vue`", "8. `AppNavigation.vue`", "10. Messages"

- Commit: `ea53476` feat(web): switch households from the navigation
- Changes: `web/src/components/HouseholdSwitcher.vue`: new; controlled `v-select`, `switchTo` (select, reset rooms and chores, `plan.load()` on Today or push to Today), error snackbar; `web/src/components/AppNavigation.vue`: watch on `householdIds` that calls `loadHouseholds`, the switcher in the app bar's `extension` slot (phone, only when `households.length >= 2`) and in the drawer's `prepend` slot; `web/src/stores/household.js`: `loadHouseholds()` empties the list without a request for fewer than two households; `web/src/i18n/locales/nav/{ro,en}.json`: `nav.household.*`
- Decisions: (1) the load watch lives in `AppNavigation`, and `showSwitcher` uses `households.length` (the critique's suggestion), so the phone row never shows empty after a failed load; (2) `loadHouseholds()` clears the list for fewer than two households, so a list from a previous sign-in never shows to a user with one household
- Tests: T8: one household → no select; two → items `Flat · Owner`, `Cabin · Member`, the newest selected. T9: from Rooms, a pick PATCHes, empties rooms and chores, routes to Today. T10: on Today, a pick reads `/households/a/plan/today` and the plan is loaded. T11: a failed PATCH keeps B selected, stays on Rooms and shows the translated error. R11: `locales.spec.js` (existing) passes
- Review focus: `switchTo` returns early on pending or on the current ID; `pending` is reset in `finally` before the navigation; the `extension` slot at 360px (manual check in task-testing)
- Deviation from the plan: steps 7, 8 and 10 are one commit, and step 10 comes before step 9: the component needs its messages and is reachable only through the navigation. The load watch is in `AppNavigation`, not the switcher (Decision 1); `loadHouseholds()` has the fewer-than-two guard (Decision 2). Both stay within the planned files. T9 waits for the route with `vi.waitFor`, because the push settles after more than one `flushPromises` in this setup

## Increment 6: plan step "9. `JoinView.vue`"

- Commit: `287d554` feat(web): make the invited household current from the join page
- Changes: `web/src/views/JoinView.vue`: Open Today runs `enter()` (pending-guarded, loading state); after `join`, a member's flow also calls `household.select(householdId)`; `openToday` stays for the final-message button only
- Decisions: Open Today reuses `enter()` instead of a new handler, so the accept, resets, navigation and error mapping are shared (the critique's suggestion to keep the final-message button on plain navigation is followed)
- Tests: T12 (`JoinView.spec.js`, modified): a member's Open Today posts accept, PATCHes `currentHouseholdId: h1`, makes h1 current although h2 is newer, and routes to Today
- Review focus: `preview.value.alreadyMember` decides whether to PATCH; a failed PATCH shows `invites.join.joinError` with its reason
- Deviation from the plan: none

## Increment 7: VUE-6 touch target (self-check against `docs/standards/`)

- Commit: `c4d1bae` fix(web): give the household switcher a 44px touch target
- Changes: `web/src/components/HouseholdSwitcher.vue`: `density="comfortable"` (48px) instead of the plan's `compact` (40px); `web/src/components/AppNavigation.vue`: `extension-height="56"`, so the 48px field fits the phone row; `web/src/components/__tests__/HouseholdSwitcher.spec.js`: the mount fills the list through `loadHouseholds()`
- Decisions: none
- Tests: T8 now also checks that one household sends no request and two send `GET /households`, so `loadHouseholds()` and its guard are covered
- Review focus: the phone app bar is now 56px + 56px for members of two or more households
- Deviation from the plan: the plan's `density="compact"` broke VUE-6 (44px targets); impact: a taller select, no scope change

## Increment 8: Open Today after an unusable link

- Commit: `65f9fac` fix(web): hide open today after an unusable invite link
- Changes: `web/src/views/JoinView.vue`: the member's Open Today button has `v-if="!message?.final"`, as the Join button has
- Decisions: no new test; the Join button's 409 test covers the same condition
- Tests: none new
- Review focus: a member whose accept answers 404 or 410 now sees only "Go to Today", not a button that retries a dead link
- Deviation from the plan: none (a gap the reuse of `enter()` opened)

## Size

About 247 changed production lines in 10 code files plus the two translation files (the plan estimated ~205); under the 300-line budget. No new dependency.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 243 passed, 0 failed (after increment 6); web 364 passed, 0 failed (after increment 8) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeded |

## Notes for testing

- Two households for one user: sign in, create a household in onboarding, then accept an invite to another (or use the demo seed and add a second ID to a profile's `householdIds` in the emulator UI).
- The switcher shows in the drawer (desktop) or in a row under the app bar (phone) only with two or more households; check the phone row at 360px (VUE-6).
- After a pick, Today shows the chosen household; a reload keeps it (stored in `users/{uid}.currentHouseholdId`).
- Open Today on an invite link of a household you already belong to makes that household current.
