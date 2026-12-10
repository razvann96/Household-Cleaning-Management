---
task: invites-ui
artifact: review
round: 1
plan_version: 2
reviewed_commit: ce68c2d    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: invites-ui, round 1

## Reviewed

- `git diff main...ce68c2d`: 19 files, +1524 / -2 lines (production: 8 files + 2 locale files, 524 lines)
- build: succeeds; test: API 234 passed, 0 failed; web 292 passed, 0 failed (41 files); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `f28e386` | 1. Router | conforms; the route record moved to increment 5 (justified: lazy import of a missing file) |
| 2 | `e3aa46f` | 2. Household store: `join(token)` | conforms; never reorders (C1), token encoded |
| 3 | `102bb81` | 3. Invites store | conforms; list only for the owner, `revoke` swallows only 404 |
| 4 | `bbdbce0` | 4. `InviteLinks.vue` | conforms; `NewInviteLink.vue` split as the plan's risk allowed; extra keys `loadError`, `linkLabel`; see F1 |
| 5 | `1038e31` | 5. `JoinView.vue` | conforms; extra key `join.joinError`; link messages final, generic ones keep Join or Retry |
| 6 | `17a851a` | 6. Settings and locales | conforms; +4 lines in `SettingsView.vue`; locales already in 4–5; see F2 |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/src/components/InviteLinks.vue:163` | The revoke dialog can be closed (Esc, outside click) while the request is pending; a failure then sets `revokeMessage` in a closed dialog and is never seen (the row stays, so no data is wrong) | — | Make the dialog `:persistent="revokePending"`, or accept |
| F2 | nit | `web/src/i18n/locales/invites/ro.json:15`, `:35` | "Valabil până {date}" lacks a preposition before the date ("Valabil până la {date}" or "până pe") | VUE-5 | Add the preposition, or accept |

No blocker, no major. Checked without findings: the guard still never redirects on a failed load; the token is only encoded into request paths and never stored; preview text renders through interpolation (no `v-html`); every call goes through `api/http.js` (VUE-3); 44px targets and wrapping button rows (VUE-6); the same keys in `ro` and `en` (T15); tests T1–T15 each check their requirement.

Budget: 524 production lines against "about 300" (AGENTS.md); the overrun is recorded in `dev-log.md` and kept by the user's decision of 2026-12-10, so it is not a finding here. `InviteLinks.vue` is 195 lines, under VUE-1's limit.

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (no placeholders; no `TODO` in the diff)
- Accepted as debt in this review: none (F1, F2 are nits, left to task-development's discretion in a later round or a follow-up)

## Decision

approved: continue with task-testing.
