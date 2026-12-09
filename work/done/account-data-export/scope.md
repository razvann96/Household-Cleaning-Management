---
task: account-data-export
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: account-data-export
roadmap_item: account-data-export
---

# Scope: Export my data (API)

## Goal

A signed-in user can download all their own personal data from the app as one JSON file through the API (GDPR Art. 20). Account deletion and the leave rules follow in `account-delete-api`, the Settings UI in `account-data-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `GET /api/me/export` answers the caller's own data as one JSON document, sent as a download (`Content-Disposition: attachment` with a `.json` file name) | Given a signed-in user with a profile, when they call it, then 200 with `exportedAt`, the profile (preferences and away period included) and one entry per household of the profile's `householdIds`. |
| R2 | Each household entry holds the household's `id`, `name`, `timezone`, the caller's `role`, the chores assigned to them, the completions they recorded (with photo metadata, no bytes), their monthly minutes and the invites they created | Given a household of members A and B, when A exports, then every listed chore has `assignee` A, every completion `by.uid` A, and B's name, completions and minutes appear nowhere. |
| R3 | The export never contains internal fields | When A exports, then no `tokenHash`, `previous`, `applied`, `memberIds` or profile `createdAt` appears in the body. |
| R4 | No profile, no export | Given a signed-in user without a profile, when they call it, then 404 and nothing is read beyond the profile. |
| R5 | A household ID in the profile that no longer exists or no longer lists the caller is skipped | Given a profile whose `householdIds` names a missing household, when exporting, then 200 without an entry for it. |

## Out of scope

- Deleting the account and the shared-data rules when a member leaves: follow-up `account-delete-api`.
- The web UI (download button in Settings): follow-up `account-data-ui`.
- Photo bytes; CSV or other formats; pagination; a whole-household export; the calendar (ICS) export: `ical-feed`.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Only the caller's own data, JSON | Art. 20 scope; no other members' data; machine-readable | No household backup | chosen |
| The whole household | Complete backup | Other members' personal data | rejected |
| Photo bytes in the export (ZIP) | Complete | A ZIP dependency, large responses | rejected |
| Export and delete in one task | One task for roadmap item 42 | About 350+ lines, over the budget | rejected (split) |
| Firebase "Delete User Data" extension (for the delete) | Ready-made | Needs Cloud Functions; no anonymize or transfer | rejected |

Sources:

- https://dataprotection.ie/en/individuals/know-your-rights/right-data-portability-article-20-gdpr
- https://www.legislation.gov.uk/eur/2016/679/chapter/III/section/3/adopted/data.html
- https://auth0.com/docs/secure/data-privacy-and-compliance/gdpr/gdpr-data-portability.md
- https://docs.nextcloud.com/server/stable/admin_manual/gdpr/subject_rights.html
- https://firebase.google.com/docs/extensions/official/delete-user-data?hl=en
- https://firebase.google.com/docs/firestore/solutions/delete-collections.md.txt

## Constraints and assumptions

- Firebase Admin SDK and Firestore queries already used (`by.uid` filter exists); no new dependency.
- One unpaginated answer: a household has at most 400 chores; completions per member are expected to stay small enough for one response.
- Timestamps are exported as ISO strings, like the other API answers.

## Impact

- Code areas touched: `api/src/routes/me.js`, `api/src/db/users.js`, `api/src/db/households.js`, `api/src/db/invites.js`, `api/src/app.js` (wiring)
- Blast radius: low: a new read-only route; nothing is written.
- Increment budget: fits (about 100 lines, about 5 files, no dependency).

## Split and placeholders

Roadmap item 42 is split: this task is the export API; no placeholder in code.

## Follow-ups

- account-delete-api: `DELETE /api/me` (204) after a recent sign-in (`auth_time` ≤ 5 min, else 403 "Recent sign-in required"); a sole-member household deleted whole (photos included); otherwise leave: ownership to the next member in `memberIds`, chores to the pool, completions kept with `by: { uid: null, name: null }` and their photos, own stats minutes and invites deleted; undo of an anonymized completion leaves stats alone; households first, then profile, then Auth user, retry-safe; accepted limit: an old ID token can recreate an empty profile for up to an hour.
- account-data-ui: Settings "Your data": download the export, delete the account after a confirmation and a fresh sign-in; "Former member" / "Fost membru" for anonymized completions in History.
- ical-feed (widened): a household ICS export of rooms and chores with their recurrence, plus the personal iCal feed for Google, Apple or Outlook Calendar.

## Open questions

- None
