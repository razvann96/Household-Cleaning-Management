---
task: household-switcher
artifact: pr
branch: household-switcher
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/56
---

# feat(households): switch between households

## Summary

A member of several households can see them by name and choose which one the app shows. The choice is stored in the profile (`users/{uid}.currentHouseholdId`), so it holds on every device, and the daily digest uses it too. A household that was just created or joined becomes current. Without a stored choice, the newest household is current, as before (D83).

## Changes

- API, profile: `PATCH /api/me` accepts `currentHouseholdId` (400 for a malformed ID, 403 for a household outside the profile, nothing written). The membership check and the write run in one transaction. `toProfile` resolves the current household: the stored choice while the profile still lists it, else the last of `householdIds`. Creating or joining a household makes it current (`api/src/validation/users.js`, `api/src/db/users.js`, `api/src/routes/me.js`)
- API, list: the new `GET /api/households` returns `[{ id, name, role }]` in profile order, with one `getAll`. It skips households that are deleted or no longer list the caller (`api/src/db/households.js`, `api/src/routes/households.js`)
- API, digest: the plan comes from the current household (`api/src/digest/run.js`)
- Web, store: `chosenId`, `currentId` by the same rule, `households`, `loadHouseholds()` and `select(id)`. `currentId` changes only after the PATCH succeeds (`web/src/stores/household.js`)
- Web, switcher: the new `HouseholdSwitcher.vue` select (name · Owner/Member) appears only with two or more households: in the drawer on desktop and in a 56 px app-bar row on phones. A pick saves the choice, resets rooms and chores and opens Today. A failure keeps the current household and shows a translated error (`web/src/components/HouseholdSwitcher.vue`, `web/src/components/AppNavigation.vue`)
- Web, join: for someone who is already a member, Open Today accepts the invite and then makes that household current. After an unusable link, only "Go to Today" is shown (`web/src/views/JoinView.vue`)
- Messages: `nav.household.*` in Romanian and English (`web/src/i18n/locales/nav/{ro,en}.json`)
- Size: about 247 changed production lines in 10 code files plus 2 translation files, with no new dependency

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (emulators with `seed:catalog` and `seed`; for two households, accept a studio invite as `demo-apartment-1`):

- `GET /api/households` returns both households in profile order. `PATCH /me` with `42`, `null` or `"../users/x"` answers 400. An unknown household answers 403, and other fields in the same body are not written either.
- At 1280 px, members of one household see no select. Members of two see "Gospodărie", and a pick on Rooms opens Today of the other household. After a reload, the choice is still current. With English, the label and the roles are translated.
- When `PATCH /me` answers 500, the current household stays selected, the page stays on Rooms and a translated error shows.
- At 360 × 740 px, the select (321 × 48 px) fits in the second app-bar row, with no horizontal scroll.
- An already-member invite link with Open Today makes that household current. A household created in onboarding becomes current, also after a reload.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

Tests: API 243 passed, web 364 passed. Lint reports no problems, and the build succeeds.

## Tech debt

- None

Known limitations (low, to be recorded in KNOWN_ISSUES):

- `PATCH /me` accepts a household that the profile lists but whose `memberIds` no longer includes the caller. This becomes reachable only with `members-manage-api`, which must unlink both fields.
- With two tabs, the last switch wins.
- On phones, the app bar is 112 px high for members of two or more households.

## Follow-ups

- members-manage-api / members-manage-ui: leaving a household, removing members and transferring ownership; removal unlinks both `householdIds` and `currentHouseholdId`
- household-create-more: create another household from the UI when one already exists
