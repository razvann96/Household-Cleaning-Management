---
task: removed-member-redirect
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: removed-member-redirect
roadmap_item: removed-member-redirect
---

# Scope: Detect a member removed while the app is open

## Goal

A member who is removed from the current household while their app is open is taken to Today of another household of theirs, or to onboarding if none is left, and is told why. Today they keep seeing "forbidden" errors until a reload, and their own Leave fails with a 404.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | An API answer 403 "Not a member of this household" to a request for the current household starts the exit | Given B was removed from the current household H, when any request for H answers that 403, then the profile is read again and B lands on Today of the household the profile names (D196), with that household's data. |
| R2 | With no household left, the exit ends on onboarding | Given H was B's only household, when R1 runs, then B lands on the onboarding page. |
| R3 | A notice says they are no longer a member | Given R1 or R4 ran, then an app-level snackbar (in `App.vue`) says B is no longer a member of that household, on whichever page B lands. |
| R4 | A 404 on their own Leave is treated as already removed | Given B was removed, when B confirms Leave and the API answers 404, then R1's exit and R3's notice run instead of the Leave error. |
| R5 | Other 403s do not start the exit | Given a role 403 (for example "Only the household owner…") or a 403 for a household that is not the current one, then no exit runs and the page shows its error as today. |
| R6 | One exit at a time | Given several requests answer the 403 together, then the profile is read once, one navigation runs and one notice is shown. |
| R7 | A removed member already on Today sees the new household's plan | Given B is on Today when R1 runs, then Today reloads the plan of the new current household (a forced reload, not a no-op replace). |
| R8 | All new text in Romanian and English | Given either language, then the notice of R3 is translated. |

## Out of scope

- Detection through the Firestore listeners (permission-denied): only the API answers trigger the exit, as in `members-manage-ui`.
- Detection while the app makes no request (no polling, no push).
- The History filters: the next task, `history-filters-ui`.
- Any API change: the 403 text and the 404 on Leave already exist.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| A hook in `web/src/api/http.js` (an error listener registered by the app) | one place sees every request; `http.js` stays free of store imports (no cycle) | touches every request's error path | chosen |
| Each store checks its own 403 | no global hook | many stores, easy to miss one | rejected |
| Notice in an `App.vue` snackbar | shown on any landing page, onboarding included | one more snackbar in `App.vue` | chosen (user, 2026-12-11) |
| Notice on Today (`TodayNotice`) | reuses a component | not shown on onboarding | rejected |
| Also handle the 404 on own Leave | Leave no longer fails for a removed member | one more trigger | chosen (user, 2026-12-11) |

Sources:

- https://router.vuejs.org/guide/essentials/navigation.html (programmatic `replace`)
- https://pinia.vuejs.org/core-concepts/outside-component-usage.html (stores outside components)
- https://vuetifyjs.com/en/components/snackbars/

## Constraints and assumptions

- The membership 403 is the only one with the text "Not a member of this household" (`api/src/routes/households.js`, `me.js`); the web app matches the API's message text, which is for developers (VUE-5) but stable.
- Reuses `exitHousehold` and `household.dropHousehold` (D196, D202); the router guard sends a user with no household to onboarding.
- No new dependency; Vue 3, Pinia, Vue Router, Vuetify as today.

## Impact

- Code areas touched: `web/src/api/http.js`, `web/src/householdExit.js`, `web/src/App.vue`, `web/src/components/MembersSettings.vue` (Leave 404), the Today plan reload, i18n messages, tests.
- Blast radius: medium: the hook sits on every API request's error path.
- Increment budget: fits (estimated about 70–100 production lines in 4–6 files); closes TD-members-manage-ui-1.

## Split and placeholders

The user's pick "removed-member-redirect + history-filters-ui" is split into two tasks (user, 2026-12-11): this one, then `history-filters-ui`.

## Follow-ups

- history-filters-ui: scoped next; user's choice (2026-12-11): the History item goes only in the Room page's chore menu, the chip and `?choreId=` work from any URL.

## Open questions

- None
