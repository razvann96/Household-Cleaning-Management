---
task: members-manage-ui
artifact: pr
branch: members-manage-ui
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/58
---

# feat(members-manage-ui): members section in settings with leave, remove and transfer

## Summary

Settings gets a Members section: every member sees who belongs to the current household and can leave it; the owner can also remove a member and hand over ownership. An owner's Leave names the heir when there is exactly one other member. Detecting a member who was removed while the app is open (scope R8) is split off to `removed-member-redirect`.

## Changes

- `web/src/stores/members.js` (new): members of the current household, `load`, `remove`, `transfer` and `leave`; the uid is URL-encoded in the member path; `transfer` reloads the invites and the household list, `remove` resets the chores store.
- `web/src/stores/household.js`: `dropHousehold(id)` removes a left household locally and re-reads `GET /me`, without touching the store state or the App profile gate.
- `web/src/householdExit.js` (new): `exitHousehold(router, id)` drops the household, resets rooms and chores and opens Today (the router guard sends a user with no household left to onboarding).
- `web/src/components/MembersSettings.vue` (new): the list (owner first, Owner / Member and You chips), owner-only Make owner and Remove on other rows, Leave, disabled with a note for a sole member, loading and error states with retry.
- `web/src/components/MemberActionDialog.vue` (new): one confirm dialog for remove, transfer and leave, with Cancel focused, the heir text for an owner's Leave and the failure reason inside the dialog.
- `web/src/views/SettingsView.vue`: the Members section before Invites.
- `web/src/i18n/locales/members/{ro,en}.json` (new): the `members` namespace.
- Tests: `members.spec.js`, `household.spec.js`, `householdExit.spec.js`, `MembersSettings.spec.js`, `SettingsView.spec.js`.
- No API change and no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (run in task-testing with Playwright on the emulators: owner Ana, members Bogdan and Cora):

- Settings → Members as owner and as member: rows, chips and role-dependent actions; Leave disabled with a note for a sole member.
- Remove and Make owner as owner; roles swap and the old owner's actions disappear; Invites shows the member note.
- Leave as member and as owner: the heir is named with one other member, "the member in the household the longest" with more; the user lands on Today of the newest remaining household, or on onboarding.
- Failures (404, 403 from a stale tab, network aborted): the reason shows in the dialog and the list stays unchanged.
- 360 px and 1280 px: no horizontal scroll, 44 px buttons, actions wrap below the name on a phone; Romanian and English.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

Note: production code is 374 changed lines in 6 files, above the "about 300" budget; the user accepted the overrun instead of a split (2026-12-11).

## Tech debt

- TD-members-manage-ui-1: no detection of removal (scope R8). A member removed while their app is open sees the "forbidden" reason on each request until a reload, and their own Leave answers 404 with an error.
- Review F1 (accepted): the Romanian wording for Make owner and Remove assumes a male member ("Fă-l proprietar", "Îl faci pe … proprietar?", "Elimini pe …?").
- Review F2 (accepted): no test for a failed Leave (error shown, `exitHousehold` not called).

## Follow-ups

- removed-member-redirect: detect the API's 403 "Not a member…" and the 404 on Leave, then reuse `exitHousehold` with a notice (removes TD-members-manage-ui-1).
- Gender-neutral Romanian wording and a failed-Leave test (review F1, F2).
