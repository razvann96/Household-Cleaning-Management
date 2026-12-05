---
task: auth-web-google
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: auth-web-google, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R9 map to Steps 1–7 and T1–T14; R9's README part goes to task-doc-updates (Tests lists its steps) |
| One logical increment; existing behavior keeps working | pass | Specs build their own router from `routes` (`router/index.js` exports it), so existing router-based specs see no guard; `App.spec.js` gets a signed-in user (T14, TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | Unchanged from round 1: 7 code files plus `package.json`, about 260 lines; locales and `.env.example` as data. `AppNavigation.vue` is 107 lines today, about 150 after (VUE-1). One runtime dependency, `firebase` |
| Testable: essential tests mapped to requirements, commands given | pass | Security and data cases: R7 (T9), R3 (T5, T12). Commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 216 lines, slightly over; the extra lines are the change table and the C1 explanation |
| Follows `docs/standards/` (rule IDs) | pass | SEC-1, SEC-3, SEC-6, SEC-12, VUE-1, VUE-3, VUE-4, VUE-5, JS-8, TEST-5, TEST-7, TEST-8 |
| Consistent with `docs/ARCHITECTURE.md` | pass | D16 locale folders; API unchanged; `main.js` installs Pinia before the router, so `useAuthStore()` in `authGuard` has an active Pinia |
| No over-engineering | pass | No VueFire, no token cache, no redirect flow |
| Placeholders recorded, with what removes them | pass | None new; `VITE_DEMO_HOUSEHOLD_ID` stays under TD-rooms-chores-views-1 |
| Snippets correct and secure | pass | The literal `import.meta.env.DEV` branch is dropped by the build; `safeRedirect` and the `getIdToken()` call inside the `try` around `fetch` unchanged from round 1 |
| Risks identified | pass | C1 resolved: the build check observes the popup URL, not bundle text, and the plan says `127.0.0.1:9099` may stay in `web/dist` |

Round 1: C1 resolved (Step 1 guard, new manual check in Tests). Suggestions 1 and 3 taken; T7 kept short.

## Required changes

None.

## Suggestions

- T10: the store's `user` is set only by the `onAuthStateChanged` listener. If T10's router uses `authGuard`, the fake `signInWithPopup` must call the stored listener with the user, or `router.replace("/rooms")` is sent back to `/sign-in`. Say so in the fake (Tests intro) when writing it.
- `routes` for `rooms`, `room` and `settings` have no `meta` today; Step 4's "merge" means adding `meta: { requiresAuth: true }` there.

## Decision

approved: development can start.
