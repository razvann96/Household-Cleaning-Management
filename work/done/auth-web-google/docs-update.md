---
task: auth-web-google
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/11
---

# Documentation update: auth-web-google

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: Google sign-in row added; shell (user name, sign-out), Rooms and Room rows updated, KI-auth-api-1 notes removed; Requirements: real project only for `deploy`; Configuration: `VITE_FIREBASE_*` and the emulator host, note for an older `web/.env.local`; Run: how to sign in as a demo member (R9); manual checks: sign-in note, check 9 (sign-in), 10 (Rooms), 11 (production build) | `scope.md`, `plan.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | Web modules: `firebase.js`, `stores/auth.js`, `router/redirect.js`, `SignInView.vue`; router, `App.vue`, `http.js`, `AppNavigation.vue`, test setup updated; sign-in flow in Main flow; decisions D47–D51 | `scope.md`, `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | Item 11 marked done with pull request 11; item 35 `ui-ux-polish` added at the user's request (UI/UX only, competitors from the brief as inspiration) | `pr.md`, the user |
| `docs/TECH_DEBT.md` | TD-web-foundation-F1 resolved; TD-rooms-chores-views-1 now removed by `onboarding-ui` only; no new items | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-auth-api-1 closed (R4); KI-auth-web-google-1 and -2 added from the test report, -3 and -4 from the plan's risks (kept by the review) | `test-report.md`, `review.md`, `dev-log.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
