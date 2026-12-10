---
task: invites-ui
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: invites-ui
roadmap_item: new        # follow-up `invites-ui` of roadmap item 37 (household-invites)
---

# Scope: Invite links in Settings and a join page

## Goal

The household owner creates an invite link in Settings, copies or shares it and revokes it; whoever opens the link signs in, sees which household invites them and joins it with one click. Until now joining worked only through the API.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Settings has an "Invite people" section; for the owner it lists the active links (created by, expiry) | Given the owner with 2 active links, when Settings opens, then both show with creator and expiry date, newest first |
| R2 | A member who is not the owner sees a short note instead of the controls | Given a member, when Settings opens, then the section reads "Only the household owner can invite people" and no list or button shows |
| R3 | The owner creates a link; the full URL (`<origin>/join/<token>`) is shown once, with its expiry | Given the owner, when they press Create link, then the new URL shows and the list gains the link |
| R4 | The new link can be copied to the clipboard | Given a shown link, when Copy is pressed, then the clipboard holds the URL and a confirmation shows |
| R5 | The new link can be shared through the device's share sheet where `navigator.share` exists | Given a browser with `navigator.share`, when Share is pressed, then it is called with a localized text and the URL; without it, no Share button shows |
| R6 | The owner revokes a link after a confirmation | Given an active link, when the owner confirms Revoke, then it disappears from the list and the link answers "not found" |
| R7 | Create failures show the API's reason (the 10-active-links cap, 403, network) | Given 10 active links, when Create is pressed, then the cap message shows and the list is unchanged |
| R8 | `/join/:token` needs sign-in; a signed-out visitor returns to it after sign-in | Given a signed-out visitor on a join link, when they sign in, then the join page of that link opens |
| R9 | The join page works for a user without a household (no redirect to onboarding) | Given a new user with no household, when they open a join link, then the preview shows, not onboarding |
| R10 | The join page shows the household name, who invited and the expiry, with a Join button | Given a valid link, when the page opens, then it shows the preview and Join |
| R11 | Join adds the user and opens Today of that household, which becomes the current one | Given a valid link, when Join is pressed, then Today of the joined household opens |
| R12 | An existing member sees "You are already a member" and a button to Today instead of Join | Given a member's own link, when the page opens, then no Join shows and the button opens Today |
| R13 | Unknown or revoked (404), expired (410) and full household (409) links show their own message | Given an expired link, when the page opens, then "This invite has expired" shows and no Join |
| R14 | All new text exists in Romanian and English | Given each language, when the section and the join page render, then no message key shows |

## Out of scope

- The QR code of a link (follow-up `invites-qr`, adds `qrcode` 1.5.4).
- An e-mail (`mailto:`) option (user's choice: Copy and Share only).
- Copying an older link again: the API returns the token only at create (D126).
- Leaving, removing members, transferring ownership, switching households (`members-manage-*`, `household-switcher`).
- API changes.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Copy + Web Share (feature-detected) | share sheet on phones; copy works everywhere | no share sheet on desktop Firefox | chosen (user) |
| Also `mailto:` | reaches desktop e-mail | more text and code | rejected (user) |
| QR code with `qrcode` 1.5.4 now | in-person invite | new dependency, over budget | follow-up |
| `uqr` (zero-dependency, SVG) for QR | no transitive deps | own rendering code | for the follow-up to weigh |
| Non-owners: short note | explains the missing controls | one more message | chosen (user) |
| After join: Today | the joined household's plan at once | — | chosen (user) |

Sources:

- https://caniuse.com/web-share
- https://web.dev/articles/web-share
- https://www.npmjs.com/package/qrcode
- https://github.com/unjs/uqr

## Constraints and assumptions

- API from household-invites as is: create (201 `{ id, token, expiresAt }`), list (no tokens), revoke (204), preview (`{ householdName, invitedBy, expiresAt, alreadyMember }`), accept (`{ householdId }`); 404/410/409 as documented.
- The owner check uses the household's `members` roles from `GET /api/households/:id`.
- Vuetify 4, `@mdi/js`, vue-i18n, the existing `api/http.js` client and `safeRedirect`; no new dependency.
- `SettingsView.vue` is 263 lines, so the section is its own component (VUE-1).
- The Clipboard API needs a secure context (localhost and HTTPS qualify).

## Impact

- Code areas touched: a new invites store, `InviteLinks.vue` (Settings section), `JoinView.vue`, `router/index.js` (route and onboarding exemption), `SettingsView.vue` (mounts the section), household store (add the joined ID), locale files.
- Blast radius: low to medium: the router guard changes for one route; no API or data change.
- Increment budget: fits (about 300 lines, 7–8 files, no new dependency).

## Split and placeholders

None needed; the QR code is a follow-up, not a placeholder.

## Follow-ups

- invites-qr: show a new link as a QR code in Settings (`qrcode` 1.5.4 or `uqr`).

## Open questions

- None
