---
task: invites-ui
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: invites-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R14 each mapped to a step and a test (T1–T15); R6's "link answers not found" is in the manual check |
| One logical increment; existing behavior keeps working | pass | guard change keeps onboarding exempt through `meta.withoutHousehold`; Settings specs send no request (no `householdIds`, so `currentId` is null) |
| Within the increment budget (files, lines, dependencies) | pass | my estimate ≈ 300–330 lines in 8 files (2 locale files), no dependency; at the upper edge, see suggestions |
| Testable: essential tests mapped to requirements, commands given | pass | `guard.spec.js` imports the real `routes`; `household.spec.js` already mocks `post`; commands match `AGENTS.md` |
| Concise: under about 200 lines, snippets only for critical parts | pass | 183 lines; snippets only for the guard, `join` and the join-page message map |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (own component, ~165 lines), VUE-2/3 (store, `http.js`), VUE-4 (one guard), VUE-5 (locale files picked up by the `import.meta.glob` in `i18n/index.js`), VUE-6, TEST-5/6/7 |
| Consistent with `docs/ARCHITECTURE.md` | fail | `join` reorders an existing ID, which the API never does (C1, D83) |
| No over-engineering | pass | no extra layers; the 404-as-revoked rule mirrors D97 |
| Placeholders recorded, with what removes them | pass | none needed |
| Snippets correct and secure | pass | token encoded in both paths; `new URL(router.resolve(...).href, origin)` keeps `BASE_URL`; `safeRedirect` accepts `/join/<token>`; API paths and status codes match `routes/households.js` and `routes/invites.js` |
| Risks identified | pass | profile 409, component size, secure context, token in URL |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 2, Step 5 ("Open Today also calls join") | `join` moves an ID already in `householdIds` to the end so the invited household becomes current. The API adds the household with `FieldValue.arrayUnion` (`api/src/db/users.js:56`), which leaves an existing ID in place, and for a member accept writes nothing (D129). After a reload `GET /me` restores the old order, so the web app's current household and the server's (the digest's, D83: last of the profile's `householdIds`) disagree, and Today silently changes household. | Make `join` mirror the API: append the ID only when it is absent, never reorder. For `alreadyMember`, "Open Today" only navigates to Today (no POST, no reset); state in the plan that an existing member sees their current household (switching is `household-switcher`). Adjust T6 or add a line: an ID already present stays where it is. |

## Suggestions

- Size sits at the edge of "about 300": if `InviteLinks.vue` passes about 165 lines during development, move the shown-link block to `NewInviteLink.vue` early (already listed as a risk) rather than after review.
- The expiry format (`Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" })`) is written twice (step 4, step 5); a small shared formatter is fine but not required.
- `invites.join.retry` may duplicate an existing common/onboarding retry key; reuse one if it exists.

## Decision

changes-requested: run task-planning again for C1.
