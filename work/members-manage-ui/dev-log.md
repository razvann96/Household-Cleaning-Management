---
task: members-manage-ui
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: members-manage-ui

## Increment 1: plan step "1. Members store"

- Commit: `b09ed30` feat(members-manage-ui): add members store with remove, transfer and leave
- Changes: `web/src/stores/members.js`: new setup store with `members`, `state`, `errorStatus`, `ownUid`, `isOwner`, `load`, `remove`, `transfer`, `leave`, and the private `toMemberList` and `memberPath`.
- Decisions: `isOwner` and `ownUid` are computeds, from the auth uid and the loaded rows, so they follow a transfer without a reload. `ownUid` is exported because the section and the dialog both need it.
- Tests: T1 (owner first, then by name; `idle` and no request without a household), T2 (`DELETE` with an encoded uid `a%2Fb%3Fc`, row dropped, chores store reset to `idle`; a 404 rejects and keeps the list), T3 (`PATCH { ownerId }`, roles from the answer, `isOwner` false, invites and `/households` reloaded).
- Review focus: `encodeURIComponent` in `memberPath` (SEC-9). `transfer` awaits two reloads that never reject.
- Deviation from the plan: none.

## Increment 2: plan step "2. household.dropHousehold(id)"

- Commit: `87c0f30` feat(members-manage-ui): drop a left household from the household store
- Changes: `web/src/stores/household.js`: `dropHousehold(id)` added and exported.
- Decisions: an answer without a `householdIds` array keeps the local list (the plan's ternary did the same).
- Tests: T4 (the profile answer is applied and `currentId` changes; a failed `GET /me` still drops the ID, falls back to the newest, and `state` stays `loaded`).
- Review focus: it never touches `state`, `loadedFor` or `errorStatus` (D84 gate).
- Deviation from the plan: none.

## Increment 3: plan step "3. householdExit.js"

- Commit: `2e0030c` feat(members-manage-ui): add exitHousehold for leaving the current household
- Changes: `web/src/householdExit.js`: `exitHousehold(router, id)`, with `TODO(TD-members-manage-ui-1)`.
- Decisions: none.
- Tests: T5 (real routes and `authGuard`, profile loaded through `ensureLoaded` with a mocked `GET /me`: from Settings to Today with rooms and chores reset; with no household left, to onboarding).
- Review focus: the order: drop first, so the guard sees the new `currentId`.
- Deviation from the plan: none.

## Increment 4: plan steps "4. MembersSettings.vue" and "5. MemberActionDialog.vue"

- Commit: `bc7242a` feat(members-manage-ui): add members section with remove, transfer and leave dialog
- Changes: `web/src/components/MembersSettings.vue`: the section (load, error with retry, rows with role and You chips, owner actions, Leave with the sole-member note). `web/src/components/MemberActionDialog.vue`: one confirm dialog for the three actions, with `leaveMessageOf`. `web/src/i18n/locales/members/{ro,en}.json`: the `members` namespace.
- Decisions: the confirm button is `primary` for transfer, `error` for remove and leave. Added `remove.label` and `transfer.label` for the buttons' `aria-label`, which names the member (a row has two buttons with the same text). Romanian uses "treburi" and "comune", as the rest of the app. Leave is also disabled while the own row is missing (it cannot happen after a load, but `ask` needs a member).
- Tests: T6 (owner A: Owner and You chips, actions only on B's row; member B: no actions), T7 (remove: `DELETE`, row gone, chores reset; a 404 shows "…could not be removed. " + the not-found reason in the dialog and keeps the row; the critique's suggestion, as 409 cannot happen here), T8 (transfer: B shows Owner, A Member, no row actions left), T9 (member's Leave: the plain text, `DELETE` with own uid, `exitHousehold(router, "h1")`), T10 (owner with one other: names Dan; with two others: the "longest" text), T11 (sole member: Leave disabled, note shown).
- Review focus: `confirm()` in the dialog: for Leave, `exitHousehold` runs after the `try`/`finally`, only after a 204, and the dialog is closed first. The `return` in the `catch` skips it on a failure.
- Deviation from the plan: steps 4 and 5 share one commit with the translations (planned in step 6), because the section's tests need the dialog and the texts. Impact: none on the code.

## Increment 5: plan step "6. Settings and translations"

- Commit: `b0b662b` feat(members-manage-ui): show the members section in settings
- Changes: `web/src/views/SettingsView.vue`: the `members` section before Invites. `web/src/views/__tests__/SettingsView.spec.js`: `mountWithLocale` takes an optional `householdIds`.
- Decisions: none.
- Tests: T12 (the section renders the member and comes before Invites). T13 (existing `locales.spec.js`) passes with the new namespace.
- Review focus: none.
- Deviation from the plan: none.

## Increment 6: trim of the section layout

- Commit: `4d84ac6` refactor(members-manage-ui): use utility classes for the member row layout
- Changes: `web/src/components/MembersSettings.vue`: the scoped CSS replaced by Vuetify `d-flex flex-wrap ga-2` classes; `web/src/components/MemberActionDialog.vue`: the text computed simplified.
- Decisions: the actions wrap below the name by natural flex wrapping when the row is too narrow (360 px), instead of a 600 px media query.
- Tests: the existing T6–T12.
- Review focus: the row at 360 px and on desktop (task-testing).
- Deviation from the plan: size. Production code is 374 changed lines in 6 files, against the planned ~310 and the "about 300" budget. Most of it is the two Vue templates. The user accepted the overrun instead of a split (2026-12-11).

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 378 passed, 0 failed (52 files) |
| test: `npm --prefix api test` | passed (exit 0); the API is unchanged |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeded |

## Notes for testing

- Two Google users on the emulators: A creates a household and invites B (Settings → Invite people), B joins.
- Settings → Members: check R1–R6 as A and as B, at 360 px and on desktop, in Romanian and English. A third member is needed for the "longest" heir text.
- Not in this task (TD-members-manage-ui-1): a member removed while their app is open sees "forbidden" errors until a reload, and their own Leave answers 404.
