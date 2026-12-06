---
task: chores-fixed-rules
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: chores-fixed-rules
roadmap_item: chores-fixed-rules
---

# Scope: Custom fixed recurrences on chore POST

## Goal

A member can create a chore that repeats on fixed calendar days, such as every Monday, every 2 weeks on Monday, the last day of the month or the first Saturday, by sending an RRULE that passes an allow-list. The rule's first due day is computed on the server, and an anchor day keeps `INTERVAL` > 1 from drifting. This removes TD-chores-write-api-1.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `{ type: "fixed", rule }` is accepted on chore POST and stored as `{ type: "fixed", rule, since }`; `rule` is stored exactly as sent | Given `FREQ=WEEKLY;BYDAY=MO`, when posted, then 201 and the stored recurrence has that rule and a `since` day key. |
| R2 | Rule shape (SEC-9): at most 200 characters; strict form, meaning uppercase `NAME=value` parts joined by `;`, no `RRULE:` prefix, no spaces, no repeated part; `FREQ` is required and is DAILY, WEEKLY, MONTHLY or YEARLY; any other part is refused (`DTSTART`, `COUNT`, `UNTIL`, `WKST`, `BYHOUR`, `BYMINUTE`, `BYSECOND`, `BYWEEKNO`, `BYYEARDAY`…) | Given `FREQ=HOURLY`, `FREQ=WEEKLY;COUNT=3`, `freq=weekly`, `RRULE:FREQ=WEEKLY` or `FREQ=WEEKLY;FREQ=DAILY`, then 400 with `fields.recurrence`. |
| R3 | Part values: `INTERVAL` 1–99; `BYDAY` is a list of MO–SU, where an ordinal (`1SA`, `-1FR`, ±1–5) is allowed only with MONTHLY or YEARLY; `BYMONTHDAY` 1–31 or −31 to −1; `BYMONTH` 1–12; `BYSETPOS` ±1–366, only together with another BY part | Given `FREQ=MONTHLY;BYDAY=-1FR` or `FREQ=MONTHLY;BYMONTHDAY=-1`, they are accepted; given `INTERVAL=0`, `FREQ=WEEKLY;BYDAY=1MO`, `BYMONTH=13` or `FREQ=MONTHLY;BYSETPOS=1`, then 400 `fields.recurrence`. |
| R4 | First due day: the first day on or after the start day (`dueOn`, else today in the household's time zone) that matches the rule's BY parts, with no interval offset; a rule without BY parts is due on the start day; `since` is that day and `nextDueAt` is its local midnight | With today 2026-12-06, given `FREQ=WEEKLY;INTERVAL=2;BYDAY=MO` and `dueOn` 2026-12-09 (a Wednesday), then `nextDueAt` is 2026-12-14 and `since` is `"2026-12-14"`; given `FREQ=WEEKLY` and no `dueOn`, then `due` is `today`. |
| R5 | `nextDueAt` in `recurrence.js` counts the rule from `since` when it is present, so `INTERVAL` keeps its phase; without `since` (catalog and seed chores) it behaves as today | Given the R4 chore, `nextDueAt(recurrence, <any day 2026-12-14…2026-12-27>)` is local midnight of 2026-12-28; a seed rule without `since` gives the same result as before. |
| R6 | The first due day must fall within 730 days of today (the `dueOn` bound); otherwise 400 `fields.recurrence`. The search is bounded to that window | With today 2026-12-06, `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29` is accepted (2028-02-29); `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=30` answers 400, and so does `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29` with `dueOn` 2028-03-01. |
| R7 | `since` is computed by the server and is part of the public chore shape; a client-sent `since` or any other extra key in `recurrence` is ignored | Given `recurrence: { type: "fixed", rule: "FREQ=DAILY", since: "2020-01-01", x: 1 }`, then the stored recurrence is `{ type, rule, since }` with the computed `since`. |

## Out of scope

- PATCH of a recurrence and resetting `since` (`chores-edit-api`); the web form and recurrence text (`chores-crud-ui`, TD-rooms-chores-views-3).
- Adding `since` to the existing catalog and seed fixed chores (all `INTERVAL` 1, so no drift).
- Time zone in the rule (`TZID`) or times of day: rules stay on floating days (D37).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Hand-written allow-list, then `rrule` 2.8.1 for occurrences | no new dependency (D37); known-good shapes (SEC-9) | a small parser | chosen |
| `RRule.parseString` as the validator | less code | accepts `COUNT`, `UNTIL`, time parts; lenient | rejected |
| `rrule-temporal` 1.5.3 | maintained (2026), Temporal-based | bundles the Temporal polyfill; rejected in D37 | rejected |
| `dueOn` → first occurrence on or after it | the chore always lands on a rule day | `dueOn` is a start day, not the due day | chosen (user) |
| `dueOn` as the exact first due day / reject when off-rule | matches elastic / strict | an off-rule first day / more errors | rejected |
| Anchor as `recurrence.since` (day key) | `INTERVAL` keeps its phase; unaffected by a time zone change (D57) | one more stored field | chosen (user) |
| `DTSTART` inside the stored rule / accept the drift | no new field / no code | against D37 / every 2 weeks drifts after each completion | rejected |
| Strict rule text / normalizing (uppercase, `RRULE:` prefix) | stored text equals what was validated / friendlier | — / two forms of one rule | strict chosen (user) |

Sources:

- https://github.com/jkbrzt/rrule (2.8.1, checked with `npm view rrule version`)
- https://datatracker.ietf.org/doc/html/rfc5545#section-3.3.10
- https://security.snyk.io/package/npm/rrule-temporal

## Constraints and assumptions

- `rrule` 2.8.1 counts `INTERVAL` from `dtstart` (checked: a Wednesday `dtstart` with `INTERVAL=2;BYDAY=MO` gives the Monday 12 days later), so the first due day is found without the interval and becomes `since`.
- `since` is a day key (`YYYY-MM-DD`); D57 re-anchors only Timestamps, so it is left alone.
- Validation stays before any read or write (API-5), every invalid field at once, in `validation/chores.js`; no new dependency.
- Today in the criteria is fixed by passing "now" to the pure functions (JS-8).

## Impact

- Code areas touched: `api/src/validation/chores.js`, `api/src/recurrence.js`, `api/src/catalog/build.js` (`buildNewChore`), possibly `api/src/db/households.js`; tests.
- Blast radius: low to medium: a new accepted input on chore POST and an optional branch in `nextDueAt`, which `completions-api` and `daily-plan-api` reuse.
- Increment budget: fits (about 120–150 lines in 3–4 files).

## Split and placeholders

None. Removes TD-chores-write-api-1 (`TODO` in `checkRecurrence`). The chore row of `docs/ARCHITECTURE.md` gains `since`.

## Follow-ups

- chores-edit-api: recompute `since` when the recurrence or `dueOn` changes.

## Open questions

- None
