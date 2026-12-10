---
task: digest-quiet-hours
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: digest-quiet-hours
roadmap_item: digest-quiet-hours
---

# Scope: Quiet hours for the daily digest (API)

## Goal

A member can store quiet hours in their profile, and the daily digest is held back until they end, so no push arrives in the member's quiet time. Resolves TD-daily-digest-1; the Settings fields come with `daily-digest-ui`.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R5 | A member sets or clears quiet hours | Given `PATCH /api/me` with `quietHours: { from: "HH:MM", to: "HH:MM" }` (may cross midnight), then the profile stores it and `GET /api/me` returns it; `null` clears it. |
| R5a | Invalid quiet hours are refused | Given `quietHours` with a bad time, a missing or extra key, a non-object, or `from` equal to `to`, then the answer is 400 with a `quietHours` field error and nothing is written. |
| R7 | Quiet hours hold the digest back to their end | Given quiet hours 22:00–09:00 and digest time 08:00, when runs happen at 08:00–08:59 local, nothing is sent and the day is not claimed; at 09:00 the digest is sent. |
| R7a | Without quiet hours nothing changes | Given no `quietHours`, the digest is due exactly as today (digest time, 08:00 when unset). |

## Out of scope

- Settings fields for quiet hours and everything else of the browser side (`daily-digest-ui`).
- A check of `digestTime` against `quietHours` in `PATCH /api/me` (user's choice: shape only).
- A system daily cap of notifications (brief, "Notificări calme"): the digest is the only push and is already at most one a day; a cap comes with the first second kind of push (v2).
- Quiet hours for anything other than the digest (no other push exists).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Defer to the end of quiet hours, same local day | the member still gets the day's plan; usual default (Braze, Klaviyo) | a window running past midnight after a late digest time skips that day | chosen (user's choice) |
| Skip the day's digest when due inside quiet hours | simplest | a common setting (quiet until 09:00, digest 08:00) loses every digest | rejected |
| Also reject `digestTime` inside quiet hours at PATCH | catches contradictory settings | reads the stored profile on every partial PATCH; more code | rejected (user's choice) |
| Suppress at display (service worker) | no API change | the push still wakes the device; not "imposed by the system" | rejected |

Sources:

- https://www.braze.com/docs/user_guide/messaging/messaging_fundamentals/quiet_hours
- https://help.klaviyo.com/hc/en-us/articles/quiet-hours-in-campaigns
- https://www.courier.com/blog/quiet-hours-delivery-windows

## Constraints and assumptions

- Times are wall-clock in the current household's time zone, like `digestTime`; the window is `from` inclusive, `to` exclusive; `from > to` crosses midnight.
- Known, documented limitation: when the quiet window lasts from before the digest time until after midnight (for example digest 23:00, quiet 22:00–07:00), that day's digest is not sent.
- No new dependency; `quietHours` follows the `away` pattern in `api/src/validation/users.js` and `api/src/db/users.js` (rebuilt object, `null` deletes the field).
- If a test goes into `api/test/digest-run.test.js`, TD-daily-digest-F1 (own project ID for the empty-project test) is fixed there.

## Impact

- Code areas touched: `api/src/validation/users.js`, `api/src/db/users.js`, `api/src/digest/digest.js` (`isDigestDue`), `api/src/digest/run.js` (passes `quietHours`).
- Blast radius: low — one optional profile field and one extra condition in the due check.
- Increment budget: fits (about 50–80 lines, 4 files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- daily-digest-ui: the quiet-hours fields in Settings (already planned).
- notification-daily-cap (v2): a system cap once a second kind of push exists.

## Open questions

- None
