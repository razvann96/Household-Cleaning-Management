---
task: household-switcher
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: household-switcher
roadmap_item: new        # follow-up household-switcher (household-invites, onboarding-ui, invites-ui)
---

# Scope: Household switcher

## Goal

A member of several households can see them by name and choose which one the app shows; the choice is saved in the profile, so it holds on every device and the daily digest uses it too.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/households` lists the caller's households as `{ id, name, role }` in `householdIds` order | Given a member of two households, when they call it, then both come back with their names and `owner`/`member` roles, and no other household appears |
| R2 | Households that are missing or no longer list the caller as a member are left out of R1 | Given a profile ID whose household is gone or has removed the caller, when R1 is called, then that ID is absent and the answer is 200 |
| R3 | `PATCH /api/me` accepts `currentHouseholdId`, which must be one of the caller's households | Given a household the caller belongs to, when they PATCH it, then `GET /api/me` returns it; given any other ID, then 400 (non-string) or 403, and nothing is written |
| R4 | The current household is `currentHouseholdId` when it is still one of `householdIds`, else the last of `householdIds` (D83 as the fallback) | Given a stale or absent `currentHouseholdId`, when the web app or the digest picks the current household, then it is the last of `householdIds` |
| R5 | The daily digest uses the R4 rule | Given a member whose `currentHouseholdId` is their older household, when the digest runs, then the plan comes from that household |
| R6 | A household just created becomes current | Given a member with one household, when they create a second, then the app shows the new one, also after a reload |
| R7 | The navigation shows a select of household names (with Owner/Member) only to members of two or more households | Given one household, then no select appears; given two, then it lists both and marks the current one |
| R8 | Choosing a household saves it (R3), resets the household-scoped stores and opens Today of that household | Given Today of household A, when the member picks B, then Today shows B's plan, and after a reload B is still current |
| R9 | A failed switch keeps the current household and shows an error | Given a PATCH that fails, when the member picks B, then A stays selected and a translated error is shown |
| R10 | "Open Today" on the join page makes the invited household current, also for someone already a member | Given a member whose current household is A, when they open B's invite link and choose Open Today, then Today shows B |
| R11 | All new text is in Romanian and English | Given each language, when the switcher and its error appear, then their text is translated |

## Out of scope

- Leaving a household, removing members, transferring ownership (`members-manage-api`, `members-manage-ui`).
- Creating another household from the UI when one exists (onboarding stays for members without a household).
- Reloading the page the member was on instead of opening Today; a per-device choice.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `currentHouseholdId` in the profile (`PATCH /api/me`) | same choice on every device; the digest follows it | an API and digest change | chosen (user) |
| Per-device choice in `localStorage` | no API write | devices disagree; the digest stays on the newest household | rejected |
| Reorder `householdIds` (move the chosen ID last) | no new field | breaks D177 (never reorder); moving an array element is not one `arrayUnion` | rejected |
| Vuetify `v-select` in the navigation drawer, 2+ households only | the project's UI kit; keyboard-accessible | one more control in the drawer | chosen (user) |
| A Settings section only | no navigation change | switching is buried | rejected |
| Names read with one `getAll(...refs)` of the households | one round trip; missing documents come back with `exists: false` | must match snapshots by ID | chosen |

Sources:

- https://docs.cloud.google.com/nodejs/docs/reference/firestore/latest/firestore/firestore (`getAll`, spread arguments)
- https://github.com/googleapis/nodejs-firestore/issues/990 (no array argument to `getAll`)
- https://www.mintlify.com/vuetifyjs/vuetify/components/select (select with object items)
- https://www.mintlify.com/vuetifyjs/vuetify/components/navigation-drawer

## Constraints and assumptions

- No migration: profiles without `currentHouseholdId` follow R4's fallback; demo seed data stays valid.
- The household-scoped stores (rooms, chores, plan, history, calendar, invites) already read `currentId` at load time; the live Today listener already watches it.
- `GET /api/households` (no ID) is authenticated but needs no membership middleware; `POST /api/households` already exists on the same path.

## Impact

- Code areas touched: `api/src/routes/households.js` (or a small new route), `api/src/db/households.js`, `api/src/routes/me.js`, `api/src/db/users.js`, `api/src/digest/run.js`; `web/src/stores/household.js`, a new `HouseholdSwitcher.vue`, `AppNavigation.vue`, `JoinView.vue`, the i18n messages.
- Blast radius: medium: every household-scoped page depends on `currentId`, and the digest's household choice changes.
- Increment budget: fits at an estimated ~220 changed production lines, but it is close to the 10-file limit (about 10 files). If planning goes over, `digest-current-household` (R5) is split off and the digest keeps D83 until then.

## Split and placeholders

None planned (see Impact for the fallback split).

## Follow-ups

- members-manage-api / members-manage-ui: leave, remove, transfer (already listed).
- household-create-more: create another household from the UI when one exists.

## Open questions

- None
