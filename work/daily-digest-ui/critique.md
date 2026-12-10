---
task: daily-digest-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: daily-digest-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R12 map to steps and tests; R9, R10 manual (scope accepts it); R12 rests on the existing `web/src/i18n/__tests__/locales.spec.js` |
| One logical increment; existing behavior keeps working | pass | moving the digest time out of the preferences form is covered by T14 (TEST-7); `PATCH /api/me` accepts any non-empty subset (`validation/users.js:86`), so `{ timeBudget }` alone is valid |
| Within the increment budget (files, lines, dependencies) | fail | files: 9 code files + the locale pair counted as one = 10, as in `work/done/pwa-install/plan.md:176`; no dependency. Lines: the plan itself says about 330, over by ~10%; own estimate about 360 (`push-sw.js` ~30 once formatted, `push.js` ~75, `digestPreferences.js` ~50, `DigestSettings.vue` ~170, removals in `memberPreferences.js`/`SettingsView.vue` ~35, rest ~10), which reaches the plan's own 350-line split trigger. See C1 |
| Testable: essential tests mapped to requirements, commands given | pass | every test row names a requirement; commands and a repeatable manual check for R9/R10 (TEST-8) given; `auth.spec.js` already mocks `firebase/auth`, so T12's order check fits |
| Concise: under about 200 lines, snippets only for critical parts | pass | 198 lines; snippets only for the worker, `enablePush` and `forgetThisDevice` |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (component split; ~170 lines planned, under 200), VUE-3 (`push.js` calls `@/api/http.js`, not `fetch`), VUE-7, JS-8 (pure `digestPreferences.js`), SEC-3, SEC-9 (same-origin URL), SEC-10 (endpoint and keys never logged) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D140 (`generateSW`, worker only in build/preview), D157 (VAPID, no FCM), D163 (ID = base64url SHA-256 of the endpoint) all match `api/src/routes/push.js` and `api/src/digest/digest.js` (`url: "/today"`, `tag: "daily-digest"`) |
| No over-engineering | pass | no option or layer beyond the requirements; T6 overlaps T10 (suggestion) |
| Placeholders recorded, with what removes them | pass | none needed; the first-load uncontrolled window (Risks) is a limitation, not a placeholder (suggestion) |
| Snippets correct and secure | pass | `forgetThisDevice` optional chain short-circuits correctly on a `null` registration; `enablePush` keeps permission as the first await and unsubscribes on a failed save; `del` resolves 204 to `null` and throws `ApiError` with `status` for the 404 check; `pwa-192x192.png` exists in `web/dist`; `push-sw.js` is matched by `globPatterns`, so its revision changes `sw.js` and triggers an update. Small gaps under Suggestions |
| Risks identified | pass | worker failure, uncontrolled window, Safari gesture, VUE-1, failed unsubscribe after DELETE, first visit before registration |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Size | Production code is estimated at about 330 lines by the plan and about 360 by this review, over the budget of about 300 lines (`AGENTS.md`, Increment budget). The scope keeps the budget at about 300; the user kept the task whole, they did not raise the limit, and the plan's own 350-line trigger is reached by this estimate. | Bring the plan to about 300 lines with a per-file estimate (for example: `enablePush` returns the subscription instead of a second `getSubscription`; merge `activeRegistration` into `enablePush`; shorter template by reusing one error-text helper; no duplicate comments). If it cannot reach about 300, take the split the scope offered (digest time and quiet hours to a follow-up, digest time stays in the preferences form, placeholder and TD recorded) or ask the user for an explicit waiver and record it in the plan. |

## Suggestions

- `push-sw.js`: put the `new URL(...)` resolution inside the `waitUntil` async body, in a `try` that falls back to `/today`; a malformed `url` now throws after `close()` and nothing opens (R10).
- R10 says an open window is focused; with `matchAll` on controlled windows only, the first-load (uncontrolled) window gets a duplicate. `includeUncontrolled: true` plus focus-then-navigate in the existing `try` would cover it; otherwise record it as a known issue in `dev-log.md`.
- `forgetThisDevice` awaits a `DELETE` with no time limit; a hung request delays sign-out, which R11 wants never blocked. Consider racing it against a short timeout.
- T6 repeats T10's no-registration case at a lower level; drop it or T10's hint case (TEST-3).
- The `"unavailable"` message is shown for any key-route failure (also a network error); word it so it is true for both.

## Decision

Changes requested: run task-planning again (C1).
