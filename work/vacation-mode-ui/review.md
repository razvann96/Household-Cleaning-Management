---
task: vacation-mode-ui
artifact: review
round: 1
plan_version: 1
reviewed_commit: f695921    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: vacation-mode-ui, round 1

## Reviewed

- `git diff main...f695921`: 21 files, +1187 / -8 lines (production: 8 code files and 2 translation files, about 361 + 66 lines)
- build: built (the "chunks larger than 500 kB" warning already exists on `main`); test: web 309 passed, 0 failed (API unchanged; 234 passed in the dev log, not rerun); lint: no problems (api, web)

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `45705bf` | 1. `awayPeriod.js` | conforms; `endsOf` sorts the day keys (critique suggestion), local getters in `toDayKey` (D99), UTC day for the API's rules (D135), `inSpread` window `to < today < to + k` matches `heldBack` |
| 2 | `bb8d519` | 2. `household.js` | conforms; a cleared period drops out of `profile` |
| 3 | `3ddf16a` | 3. Vuetify locale through vue-i18n | conforms to the plan's snippet; specs without i18n keep Vuetify's defaults; T14 checks texts and first weekday before and after a switch |
| 4 | `0df31c9` | 4. `AwayPeriodSettings.vue` (+ step 6 texts) | conforms; deviations justified (texts moved with the component, hint under the button row); pending guard before `checkRange`; `fields.away` shown as a translated key (VUE-5, VUE-7); no browser-zone fallback (D29); see F1 |
| 5 | `47d36ab` | 5. `TodayAway.vue` and `TodayView.vue` | conforms; `v-if` / `v-else-if` / `v-else` chain intact; `load()` after "I'm back" |
| 6 | `d10a26a` | 6. `SettingsView.vue` | conforms; section only with a loaded profile; the load-error spec gains an assertion, nothing weakened (TEST-7) |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/AwayPeriodSettings.vue:29` | Until the household GET answers (or when it fails), the status uses the UTC day, so near midnight "Upcoming"/"Ongoing"/"Ended" can differ by one day from the household's day and change once the zone arrives. Recorded as a decision in the dev log; harmless | — | none; task-doc-updates may note it with the plan's risk 4 |

No blocker, major or minor findings. Security: no new API surface; the only new requests are `PATCH /me` and `GET /households/:id` through `api/http.js` (VUE-3, VUE-8). Tests cover every requirement R1–R9 with real assertions (request bodies, shown texts, no request on a client-side refusal, no double send).

Size: about 361 production code lines plus 66 JSON lines in 10 files, over the ~300-line budget; the user accepted it (dev log), so it is not a finding.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders)
- Accepted as debt in this review: none (F1 needs no change)

## Decision

Approved: continue with task-testing (the dev log's notes for testing list the manual picker checks).
