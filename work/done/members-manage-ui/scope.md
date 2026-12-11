---
task: members-manage-ui
artifact: scope
version: 1
status: confirmed          # draft | confirmed (only after the user confirms)
branch: members-manage-ui
roadmap_item: members-manage-ui
---

# Scope: Members section in Settings (leave, remove, transfer)

## Goal

In Settings, every member sees who belongs to the current household and can leave it; the owner can also remove a member and hand over ownership. A member removed while the app is open is taken to their remaining household (or onboarding) with a notice, instead of seeing errors.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A "Members" section in Settings lists the current household's members with name, role and a "you" mark | Given a household with owner A and member B, when either opens Settings, then both names show, A marked Owner, and the viewer's own row marked as theirs. |
| R2 | Owner only: Remove on another member's row, after a confirmation naming them | Given owner A, when A confirms Remove on B, then `DELETE …/members/B` is sent and B disappears from the list; a member sees no Remove. |
| R3 | Owner only: Make owner on another member's row, after a confirmation | Given owner A, when A confirms Make owner on B, then `PATCH /households/:id { ownerId: B }` is sent, B shows as Owner, A as Member, and A's Remove / Make owner actions disappear. |
| R4 | Every member can Leave, after a confirmation | Given member B, when B confirms Leave, then `DELETE …/members/B` is sent, the profile is reloaded and B lands on Today of their newest remaining household, or on onboarding if none is left. |
| R5 | An owner's Leave dialog names the heir | Given owner A with members B, C (join order), when A opens Leave, then the dialog says B becomes the owner. |
| R6 | A sole member cannot leave | Given an owner who is the only member, then Leave is disabled with a note explaining why (the API answers 409). |
| R7 | A failed action shows its reason and changes nothing | Given any action that answers an error (network, 403, 404, 409), then an error with the reason shows in the dialog or section and the list stays as it was. |
| R8 | A removed member is detected on their next request | Given B's app is open on a household B was removed from, when any request answers 403 "Not a member of this household" for the current household, then the profile reloads, B goes to Today of a remaining household (or onboarding), and a notice says they are no longer a member. |
| R9 | All new text in Romanian and English | Given either language, then every label, dialog and notice of R1–R8 is translated. |

## Out of scope

- API changes: the routes of `members-manage-api` are used as they are.
- Detection through the Firestore listeners (permission-denied): only the API's 403 triggers R8.
- Refreshing member names after a rename (`member-name-refresh`), deleting a household, account deletion.
- Revoking invites on transfer.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Section visible to all; owner gets row actions | members see who is in; one component | the role decides the actions | chosen (user) |
| Owner-only section, member gets only Leave | simpler | members cannot see who shares the home | rejected |
| After leaving: reload, go to Today | the router guard already sends a household-less user to onboarding | — | chosen (user) |
| Owner Leave names the heir (API auto-transfer) | no extra step, no surprise | heir by join order | chosen (user) |
| Owner must transfer before leaving | explicit | an extra step the API does not need | rejected |
| Detect removal on the API's 403 "Not a member…" | one place (the HTTP client or one hook), works on every page | matches on the error text | chosen (user) |
| Detect removal via the Firestore listeners | live | only on Today; a second path | rejected |
| Vuetify `v-list` rows + one `v-dialog` confirm | already used (InviteLinks, delete dialogs); no new dependency | — | chosen |
| A confirm-dialog library (`vuetify-use-dialog`) | promise API | a new dependency for three dialogs | rejected |

Sources:

- https://0.vuetifyjs.com/components/disclosure/alert-dialog/
- https://npmjs.com/package/vuetify-use-dialog
- `work/done/members-manage-api/scope.md` (routes, 403/404/409 rules)

## Constraints and assumptions

- Vue 3.5, Vuetify 4.3, Pinia; tests in Vitest; no new dependency.
- Members come from `GET /api/households/:id` (`members: { uid: { name, role } }`); the heir is the next member in join order. `memberIds` is not exposed (API-9), so the order is assumed to be the `members` map's key order as the API returns it; to be confirmed in planning, else the dialog says "the next member" without a name.
- The membership 403 is the only one with the text "Not a member of this household"; role 403s ("Only the household owner…") must not trigger R8.

## Impact

- Code areas touched: `web/src/views/SettingsView.vue`, a new `MembersSettings.vue` (and a members store or functions in the household store), `web/src/api/http.js` or `App.vue` (R8), Today notice, i18n messages, tests.
- Blast radius: medium: R8 hooks into every API request's error path.
- Increment budget: fits, but close (estimated ~250–300 production lines, 5–7 files). If the plan exceeds it, R8 becomes the follow-up `removed-member-redirect`.

## Split and placeholders

None planned; see the fallback above.

## Follow-ups

- removed-member-redirect: R8, only if planning splits it off for the budget.

## Open questions

- None
