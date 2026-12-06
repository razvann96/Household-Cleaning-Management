---
task: onboarding-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: onboarding-ui
roadmap_item: onboarding-ui
---

# Scope: Onboarding from a home template

## Goal

A signed-in user without a household chooses a home template (studio, 2–3 room apartment, house), names the household and creates it, then lands on its Rooms page. The web app takes the current household from the user's profile instead of `VITE_DEMO_HOUSEHOLD_ID` (removes TD-rooms-chores-views-1). A user who already has a household can create another one from Settings.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A Pinia household store loads the profile (`GET /api/me`) once per sign-in; the current household is the last ID in `householdIds` (VUE-2) | Given a profile with `householdIds: ["a", "b"]`, when the store loads, then the current household is `b` |
| R2 | The rooms and chores stores read the household ID from the household store; `config.js` and `VITE_DEMO_HOUSEHOLD_ID` are removed | Given a demo member signed in on the seeded emulators, with no `VITE_DEMO_HOUSEHOLD_ID`, when they open Rooms, then their household's rooms are listed |
| R3 | The guard sends a signed-in user with no household from any protected page to `/onboarding` (`requiresAuth`) (VUE-4) | Given a profile with `householdIds: []`, when the user opens `/rooms`, then they land on `/onboarding` |
| R4 | A failed profile load shows a translated error state with a retry, and never redirects to onboarding | Given `GET /api/me` answers 500, when the user opens `/rooms`, then an error state is shown and the path is not `/onboarding` |
| R5 | The onboarding page lists the templates (`GET /api/catalog/templates`) by translated name and room count, sorted by room count (KI-chore-catalog-api-1) | Given the seeded catalog, then the page shows studio, apartment, house in that order |
| R6 | After a template is chosen, a name field is prefilled with its translated name; the name is checked like the API (trimmed, 1–60 characters) before sending, and the API's `fields.name` is shown next to it (VUE-7) | Given a name of spaces only, when the user presses create, then a translated message shows next to the field and no request is sent |
| R7 | Create sends `POST /api/households` with `name`, `templateId`, the browser's time zone (`Intl`) and the current UI language as `locale` (`http.js` gains `post`) | Given the user chose "house" with the UI in English, when they press create, then the body has `templateId: "house"`, `locale: "en"` and the browser's zone |
| R8 | On 201 the new household becomes current, the rooms and chores stores are reset, and the user lands on Rooms showing the new household | Given a successful create, then `/rooms` lists the new household's rooms, not the previous household's |
| R9 | A 409 (no profile, 10 owned households) or another failure shows one translated message; the user stays on the page and the current household does not change | Given `POST` answers 409, then a translated message is shown and the current household is unchanged |
| R10 | Settings has a "New household" link to `/onboarding`; a user who has a household sees a way back on the onboarding page | Given a user with a household, when they open Settings and follow the link, then the onboarding page shows, with a back link to Rooms |
| R11 | README: onboarding needs `npm --prefix api run seed:catalog`; `VITE_DEMO_HOUSEHOLD_ID` removed from `web/.env.example` and README | Given a fresh checkout following README, then onboarding lists the templates and no `.env` step mentions the demo household |

## Out of scope

- Unticking rooms, appliances or chores: the API cannot take exclusions yet (follow-ups `onboarding-exclusions`, then `onboarding-tick-list`).
- Switching between households (item 32 `household-invites`, by the user's choice); until then an older household is hidden once a newer one exists (a known issue).
- A time zone field (the zone is taken silently; PATCH can change it later); renaming the household.
- Clearing the stores on sign-out (KI-auth-web-google-3 stays open); full error texts for every status (`validation-messages`).
- Any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Household from `GET /api/me` `householdIds`, newest | no API change; a new household shows at once | an older one is hidden until switching | chosen (user) |
| A new list route `GET /api/households` with names | a switcher could follow | an API change, over budget | rejected |
| Template cards on one page, then the name field | short; one screen at 360 px | none for two steps | chosen |
| Vuetify `v-stepper` (in core 4.3.6) | visible progress | heavy for two steps; worth it with the tick list | rejected for now |
| `v-treeview` with checkboxes (in core 4.3.6) | fits the later tick list | not needed without exclusions | deferred to `onboarding-tick-list` |
| Create, then delete unticked items by DELETE routes | no API change | many requests, not atomic | rejected (user) |
| Time zone from `Intl.DateTimeFormat().resolvedOptions().timeZone`, not shown | one field less | a wrong zone is fixed only by PATCH later | chosen (user) |

Sources:

- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/resolvedOptions
- https://www.mintlify.com/vuetifyjs/vuetify/components/stepper (mirror; `VStepper` and `VTreeview` confirmed in the installed `vuetify` 4.3.6)
- https://www.mintlify.com/vuetifyjs/vuetify/components/treeview
- https://www.commonsensemedia.org/app-reviews/sweepy-home-cleaning-schedule (the brief's onboarding risk)

## Constraints and assumptions

- `POST /api/households` answers 201 with `{ id, name, timezone, ownerId, members }` and links the household to the profile (households-write-api); 409 for no profile or 10 owned households.
- Demo profiles already hold `householdIds: [<demo id>]` (seed), so demo sign-in keeps working without the variable.
- Template names come from `catalog.templates.*` in the web catalog locale; room counts from the summaries' `roomTypes`.
- No new dependency. Tests mock `http.js` (TEST-5); R4, R6 and R9 each get an error-case test.

## Impact

- Code areas touched: `web/src/api/http.js`, new `web/src/stores/household.js`, `stores/rooms.js`, `stores/chores.js`, `config.js` (removed), `router/index.js`, new `views/OnboardingView.vue`, `views/SettingsView.vue`, new `i18n/locales/onboarding/{ro,en}.json`, `web/.env.example`, README; tests that mock `config.js`.
- Blast radius: medium. Every protected page now waits for the profile; the existing store and view tests change their household source (TEST-7: R2).
- Increment budget: fits, tightly (about 8 code files, about 280 lines, plus two translation files).

## Split and placeholders

This task is the first slice of item 22: create from a whole template. `onboarding-exclusions` (API) and `onboarding-tick-list` (UI) add the unticking. No placeholder in code: the page simply has no tick list.

## Follow-ups

- onboarding-exclusions: already listed; now needed before `onboarding-tick-list`.
- onboarding-tick-list: untick rooms, appliances and chores on the onboarding page (`v-treeview`), sent with the create.

## Open questions

- None
