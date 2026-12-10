---
task: invites-ui
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: invites-ui

## Increment 1: plan step "1. Router"

- Commit: `f28e386` feat(web): let routes opt out of the onboarding redirect with a meta flag
- Changes: `web/src/router/index.js`: `onboarding` gets `meta.withoutHousehold`; `authGuard` checks `!to.meta.withoutHousehold` instead of `to.name !== "onboarding"`
- Decisions: none
- Tests: existing "sends a signed-in user without a household to onboarding, and keeps them there" covers the onboarding exemption
- Review focus: the guard condition: a failed profile load still never redirects
- Deviation from the plan: the `/join/:token` route record moved to increment 5. Why: its lazy import of `JoinView.vue` would break the build before that file exists, and T1/T2 need the page. Impact: none on scope or budget

## Increment 2: plan step "2. Household store: join(token)"

- Commit: `e3aa46f` feat(web): join a household through an invite token in the household store
- Changes: `web/src/stores/household.js`: `join(token)` posts to `/invites/<encoded token>/accept`, appends the ID only when it is not in the list yet, and is exported
- Decisions: none
- Tests: T6: the token is URL-encoded; a new ID is appended after the earlier ones (their order is unchanged, as the critique suggested) and becomes current; an ID that is already present stays where it is
- Review focus: the order of the list never changes (matches `arrayUnion`, D83/D129)
- Deviation from the plan: none

## Increment 3: plan step "3. Invites store"

- Commit: `102bb81` feat(web): add the invites store to list, create and revoke invite links
- Changes: `web/src/stores/invites.js`: new setup store with `invites`, `isOwner`, `state`, `errorStatus`, and `load`, `create`, `revoke`
- Decisions: `ownName` is a plain variable in the closure, not a ref, because no component reads it
- Tests: T3: the owner gets two GETs and the list; a member gets only the household GET and `isOwner` false; with no household there is no request and the state is `idle`. T4: a created link goes first, with the owner's name; a 409 rejects and the list stays. T5: a revoked link is removed, also on a 404
- Review focus: `revoke` swallows only the 404; `load` asks for the list only for the owner (a member would get 403)
- Deviation from the plan: none

## Increment 4: plan step "4. InviteLinks.vue"

- Commit: `bbdbce0` feat(web): add the invite links section with create, copy, share and revoke
- Changes: `web/src/components/InviteLinks.vue`: heading, loading and error states, the member note, the list with Revoke, Create link, and the revoke dialog. `web/src/components/NewInviteLink.vue`: the shown URL (read-only, selects itself on focus), "Valid until", the shown-once note, Copy and Share with their messages. `web/src/i18n/locales/invites/{ro,en}.json`: the `settings` and `share` keys
- Decisions: the shown-link block is split out at once (the plan's risk at about 165 lines); `InviteLinks.vue` is 195 lines. The share text names the app through `{app}` = `common.appName`, not a repeated literal. `NewInviteLink` is keyed by the invite ID, so a new link clears the previous Copy message. Two keys the plan did not list: `settings.loadError` (load failure, as the preferences section has) and `settings.linkLabel` (the field's label)
- Tests: T7: the owner sees 2 rows with creator and expiry, newest first; a member sees the note, no list and no Create, and no list request is sent. T8: Create shows `<origin>/join/<token>`; Copy writes it to a stubbed clipboard and shows "Link copied."; Share is hidden without `navigator.share`, and with a stub it is called with the URL. T9: a 409 shows the cap message, the list is unchanged and no link is shown. T10: Revoke opens the dialog without a request; confirming sends `del` and removes the row
- Review focus: `joinUrl` goes through `router.resolve`, so `BASE_URL` is kept. The Copy failure path also covers a missing `navigator.clipboard` (the TypeError is caught). An `AbortError` from Share shows nothing. The dialog's `@update:model-value` clears `revoking` on outside click or Esc
- Deviation from the plan: `NewInviteLink.vue` is an 8th production file (as the plan's risk allowed); the locale files come here instead of step 6 because this step's tests read them. Impact: none on scope

## Increment 5: plan step "5. JoinView.vue"

- Commit: `1038e31` feat(web): add the join page that previews an invite and joins its household
- Changes: `web/src/views/JoinView.vue`: the preview, Join, Open Today for a member, link-specific and generic errors, Retry and "Go to Today". `web/src/router/index.js`: the `/join/:token` route (`requiresAuth`, `withoutHousehold`) before `sign-in`. `web/src/i18n/locales/invites/{ro,en}.json`: the `join` keys
- Decisions: `messageOf(error, genericKey)` returns `{ key, reason?, final }`. `final` (404/410/409) hides Join and Retry; a generic failure keeps Join (when joining) or offers Retry (when previewing). A generic accept failure has its own sentence, `join.joinError`, instead of the preview's "could not be loaded" (one key more than the plan). Link messages show through `BaseState` like the generic ones, so they have the same error icon and `role="alert"`
- Tests: T11: the preview shows the name, inviter and expiry; Join posts to accept, makes `h2` current, resets rooms and chores and opens `today`. T12: `alreadyMember` shows no Join; Open Today opens `today` with no POST. T13 (`it.each`): a 410 or 404 preview shows its own text, with no Join and no Retry. T14: an accept answered 409 shows "full", hides Join and stays on the page. T1: a signed-out visitor goes to `/sign-in?redirect=/join/abc`. T2: a loaded profile without households stays on `/join/abc`
- Review focus: the token is only encoded into the request paths and never stored. Open Today sends no request and resets nothing. "Go to Today" shows only for a final error and only when the user has a household
- Deviation from the plan: the route record from step 1 lands here (see increment 1); the extra key `join.joinError`

## Increment 6: plan step "6. Settings and locales"

- Commit: `17a851a` feat(web): show the invite links section in Settings
- Changes: `web/src/views/SettingsView.vue`: imports `InviteLinks` and mounts it in `<section data-testid="invites">` after notifications (+4 lines)
- Decisions: none
- Tests: the existing `SettingsView.spec.js` passes unchanged: its stores have no household, so the section sends no request (TEST-7). T15 (existing `locales.spec.js`): the `invites` feature has the same keys in `ro` and `en`
- Review focus: none
- Deviation from the plan: the locale files were added in increments 4 and 5

## Budget

| Measure | Plan | Actual |
| --- | --- | --- |
| Production lines changed | about 320 | 524 (about 470 without blank lines) |
| Production files | 7 | 8 (+ 2 locale files) |
| New dependencies | none | none |

The overrun comes mostly from Vuetify templates, which Prettier formats with one attribute per line (`InviteLinks.vue` 195, `JoinView.vue` 149, `NewInviteLink.vue` 86, the store 66). The user chose to keep the code and record the overrun (2026-12-10); the plan already says the two halves are not useful alone.

## Commands

| Command | Result |
| --- | --- |
| test (API): `npm --prefix api test` | 234 passed, 0 failed (run once, at step 1; `api/` is unchanged) |
| test (web): `npm --prefix web run test:unit -- --run` | 292 passed, 0 failed (41 files), after step 6 |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems (API run at step 1; web after each step) |
| build: `npm --prefix web run build` | succeeds, after each step |

## Notes for testing

- Start the emulators, the API and the web app (`start` in `AGENTS.md`). Two Google accounts are needed (the Auth emulator accepts any).
- Owner: Settings › Invite people › Create link, then Copy and paste the URL. Share appears only where `navigator.share` exists (most phones; Chrome on desktop with some OS versions).
- The URL is shown only once; after a reload, the list shows the link without its URL (D126).
- Second account, signed out: open the URL, sign in, and the join page (not onboarding) opens; Join opens Today of that household.
- Revoke a link, then open its URL: "This invite link does not exist or was revoked."
- Create 10 links to see the cap message.
- An existing member who opens a link sees Today of their current household, which may be a different one (`household-switcher`).
