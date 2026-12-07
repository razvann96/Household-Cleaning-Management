---
task: today-more-states
artifact: scope
version: 1
status: confirmed            # draft | confirmed (only after the user confirms)
branch: today-more-states
roadmap_item: today-more-states
---

# Scope: Partly done, Skip, Postpone and "Did it yesterday" on Today

## Goal

From a Today row, a member can record a chore as partly done, skipped, postponed to a chosen day, or done yesterday, and undo it right after. Until now, Today offers only Done.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | Every Today row, in the plan and in "If you have more time", gets a ⋮ menu (44 px, labelled with the chore's title) with Partly done, Skip, Postpone… and Did it yesterday, next to Done | Given a plan and a later chore, when each row's ⋮ opens, then the four items show |
| R2 | Partly done sends `POST .../completions` with `{ status: "partial" }` and no minutes (the API records half of the chore's minutes) | Given a planned chore, when Partly done is picked, then one POST with that body is sent, the row leaves and the plan is fetched again |
| R3 | Skip sends `{ status: "skipped" }` | Given a planned chore, when Skip is picked, then one POST with that body is sent, the row leaves and the plan is fetched again |
| R4 | Postpone… opens a dialog with presets Tomorrow, In 3 days and Next week (+7) and a native date field limited to tomorrow … +30 days in the household's zone (`days.js`, D100); it sends `{ status: "postponed", until }` | Given today 2026-12-07, when "In 3 days" is picked, then the POST carries `until: "2026-12-10"`; given a picked day outside the range, then nothing is sent and the field shows an error |
| R5 | Did it yesterday sends `{ status: "done", on: <the plan's day − 1> }` | Given the plan's day 2026-12-07, when it is picked, then the POST carries `on: "2026-12-06"` and the plan is fetched again |
| R6 | After each of R2–R5 succeeds, the Undo snackbar (D101) shows an action-specific text, for example "<title> postponed to <day>"; Undo works as after Done | Given a postpone just made, when Undo is tapped, then the DELETE names the returned completion ID and the plan is fetched again |
| R7 | A 409 shows a message that fits the day: "already recorded today", or "already recorded yesterday" for R5; the plan is fetched again | Given the R5 POST answers 409, then the "yesterday" message shows, not the "today" one |
| R8 | While a row's request runs, its Done and ⋮ are disabled; other errors keep the row and show one translated message (as R7 and R9 of today-ui) | Given a pending Skip, when Done is tapped, then no second POST is sent |
| R9 | All new text in Romanian and English | Given the language is EN, then every new label, preset and message is English, and RO likewise |

## Out of scope

- Entering real minutes for Partly done or Done (the API default is used).
- Other past days than yesterday (the API accepts 7 back) → follow-up.
- Whole-room check-off → `today-room-checkoff`; any API change.
- Focus after the row leaves (as KI-chore-delete-ui-1) and the 360 px layout of KI-today-ui-1: kept as they are, recorded if they get worse.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| ⋮ `v-menu` per row, as `ChoreRow.vue` (D96) | one pattern in the app; Done stays one tap | one more button per row at 360 px | chosen |
| Separate buttons per state | visible | four buttons do not fit a phone row | rejected |
| Postpone: presets + native date field in a dialog | the common days in one tap, any day reachable; native field has no zone shift (D99) | more code than one field | chosen (user) |
| Postpone: date field only / tomorrow only | less code | slower / drops "pick the day" | rejected |
| Partial: API default minutes / ask for minutes | one tap / exact | inexact / one more step | default chosen |
| Undo for all four actions / only Done | every mistake reversible; the undo route works for any completion | — | all four chosen |

Sources:

- https://www.mintlify.com/vuetifyjs/vuetify/components/menu (v-menu activator slot, Vuetify 3+ API, as used by 4.3)
- https://nordhealth.design/components/overflow-list-menu (overflow menu needs a labelled trigger)
- https://pinwork.app/guide/defer-snooze/ (presets Tomorrow / Next week plus a custom day)
- https://docs.vismasoftware.no/approval/release-notes/2026-08-01-a-simpler-way-to-postpone-tasks/ (date picker defaulting to tomorrow, no past days)

## Constraints and assumptions

- The completion POST accepts `status` done, partial, skipped, postponed; `on` up to 7 days back; `until` tomorrow … +30 days (completions-api); partial and skipped move `nextDueAt` along the repeat, postponed to `until`, so the row leaves Today in all cases.
- One completion per chore and day (D73): a partial today blocks a Done today (409).
- A day before the chore's last completion only records (D74); "Did it yesterday" then changes no schedule, and the refetch shows that.
- Days come from the plan's `day` and `days.js`, never from the browser clock; Vuetify 4.3, the store and refetch rules of today-ui (D102).

## Impact

- Code areas touched: `components/PlanRow.vue`, a new postpone dialog component, `stores/plan.js`, `views/TodayView.vue`, `i18n/locales/today/{ro,en}.json`.
- Blast radius: low. Today only; the API and the other pages are unchanged.
- Increment budget: fits (about 200–250 production lines, 6 files, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- today-past-days: record a completion for any of the last 7 days, not only yesterday.

## Open questions

- None
