---
task: onboarding-ui
artifact: pr
branch: onboarding-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/22
---

# feat(web): onboarding from a home template

## Summary

A signed-in user without a household chooses a home template (studio, 2–3 room apartment, house), names the household and creates it, then lands on its Rooms page. The web app now takes the current household from the user's profile (`GET /api/me`, the newest of `householdIds`) instead of `VITE_DEMO_HOUSEHOLD_ID`, which is removed (resolves TD-rooms-chores-views-1). A user who already has a household can create another one from Settings. No API change.

## Changes

- `web/src/api/http.js`: exports `post`.
- `web/src/stores/household.js` (new): Pinia setup store; loads the profile once per signed-in uid, `currentId` is the last household ID, a failed load is an `error` state (never "no household"), `create(body)` posts `/households` and makes the new household current.
- `web/src/stores/rooms.js`, `chores.js`: read the household from the household store and gain `reset()`; `web/src/config.js` and its test are deleted.
- `web/src/router/index.js`: new protected `/onboarding` route; the guard loads the profile and sends a user with no household to onboarding, but never on a failed load.
- `web/src/App.vue`: on protected pages, a failed profile load shows a translated error with a retry button instead of the page; the gate stays up until a navigation ends with the profile loaded.
- `web/src/views/OnboardingView.vue` (new): template cards sorted by room count (keyboard-operable), a name field prefilled with the template's name and checked like the API (trimmed, 1–60 characters), create with the browser's time zone and the UI language, one request while one is pending, translated errors for 400/409/network, a back link to Rooms when a household exists.
- `web/src/views/SettingsView.vue`: "New household" link to `/onboarding`.
- `web/src/i18n/locales/onboarding/{ro,en}.json` (new): the onboarding texts.
- `web/.env.example`: `VITE_DEMO_HOUSEHOLD_ID` removed.
- Tests: new `household.spec.js`, `guard.spec.js` cases, `App.spec.js` cases and `OnboardingView.spec.js`; the store and view tests seed the household store instead of mocking `config.js`.

Size: about 340 changed lines of production code in 10 files plus the 2 locale files (over the ~300 budget by the two review fixes; accepted in review round 2). No new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks, with the emulators, `npm --prefix api run seed:catalog`, `npm --prefix api run seed`, the API and the web app, and no `VITE_DEMO_HOUSEHOLD_ID` in `web/.env.local`:

- Sign in as `demo-apartment-1@example.com`: `/rooms` lists the demo apartment's 7 rooms.
- Sign in with a new account: any protected page leads to `/onboarding`, which lists Studio (4 rooms), the 2–3 room apartment (7) and House (11). Choose House by keyboard (Enter), keep the name and create: Rooms lists 11 rooms; the POST body has `templateId`, `locale` and the browser's zone.
- A name of spaces or 61 characters shows the message next to the field and sends nothing.
- Settings → "New household" opens onboarding with a back link to Rooms; at 10 owned households, create shows a translated error and the current household stays.
- Stop the API and reload `/rooms`: the profile error and "Try again" show and the path stays; start the API and retry: the page (or onboarding) shows.
- Check onboarding at 360 px: no horizontal scroll, targets at least 44 px.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 2 | approved |
| Tests | `test-report.md`, round 1 | pass (API 143, web 82 passed); R11's README part is done by task-doc-updates |

## Tech debt

- None added. Resolved: TD-rooms-chores-views-1 (`config.js` and `VITE_DEMO_HOUSEHOLD_ID` removed).

## Follow-ups

- onboarding-exclusions: the API accepts rooms, appliances and chores to leave out of a template.
- onboarding-tick-list: untick rooms, appliances and chores on the onboarding page (`v-treeview`), sent with the create.
- Known issue: with an empty catalog (`seed:catalog` not run) the onboarding page shows only the intro, with no hint (test report E18).
- Known issue: an older household is hidden once a newer one exists, until `household-invites` adds switching.
