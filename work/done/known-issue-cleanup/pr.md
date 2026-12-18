---
task: known-issue-cleanup
artifact: pr
branch: known-issue-cleanup
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/76
---

# fix(web): close five known issues (long names, stale "Saved.", delete focus, update snackbar, empty onboarding)

## Summary

Closes five open web known issues:

- Long room and appliance names now end in "…", and their `title` holds the full name.
- The Away section no longer shows an old "Saved.".
- After a cancelled chore delete, the focus returns to the ⋮ button that opened the dialog.
- The update snackbar can be closed without a reload, and the service worker skips Firebase Hosting's `/__/` paths.
- A new user who finds the template catalog empty sees a message and a hint to join a household through an invite link.

No API change and no new dependency.

## Changes

- Rooms card title: the name is cut with "…", the full name is in `title`, the icon does not shrink (`web/src/views/RoomsView.vue`; KI-ui-ux-polish-1, TD-ui-ux-polish-F1).
- Room page appliance chip: the name is cut with "…" and the full name is in `title`; the chip is at most as wide as the page and still opens Rename/Delete (`web/src/views/RoomView.vue`; KI-appliances-crud-ui-1).
- Settings › Away: Save hides an earlier "Saved." and an earlier failure before it checks the range (`web/src/components/AwayPeriodSettings.vue`; KI-vacation-mode-ui-1).
- Chore delete dialog: after Cancel, Escape or a click outside, the focus returns to the opener's ⋮. A confirmed delete keeps the existing focus move (`web/src/components/RoomChores.vue`; KI-ui-known-issue-fixes-1).
- Update snackbar: a translated "Later" button closes it without a reload (`web/src/components/UpdateSnackbar.vue`, `i18n/locales/install/{en,ro}.json`; KI-pwa-install-3, TD-pwa-install-F2).
- Service worker: `navigateFallbackDenylist` also skips `/^\/__\//` (`web/vite.config.js`; TD-pwa-install-F1).
- Onboarding with no templates: a translated empty state and an invite hint, with no cards and no create form (`web/src/views/OnboardingView.vue`, `i18n/locales/onboarding/{en,ro}.json`; KI-onboarding-ui-1).
- Size: production code is 11 files, +58/−9 lines (7 code files and 4 i18n files). Tests are in 5 spec files.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (from `test-report.md`, 360 px, emulators):

- Rename a room and an appliance to 60 characters. The card title and the chip end in "…" inside the page, the icons stay and a hover shows the full name. A tap on the chip opens Rename/Delete.
- Settings › Away: save a period, then type a 91-day range and press Save. Only the field error shows; "Saved." is gone.
- Room page, keyboard: open Delete from a row's ⋮, then press Cancel. Do it again with Escape and with a click outside. Each time the focus ring is on that ⋮. A confirmed delete moves the focus to the next row's ⋮.
- Production build with the worker in control: change `dist/sw.js` and reload. "Later" closes the snackbar without a reload; "Reload" loads the new version. `/__/auth/handler` comes from the network, not from the worker.
- Empty Firestore (no `seed:catalog`), new account on `/onboarding`: the empty message and the invite hint show in Romanian and English.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (782 tests: API 263, web 519; lint clean; build ok) |

## Tech debt

- None new. This change pays off TD-ui-ux-polish-F1, TD-pwa-install-F1 and TD-pwa-install-F2.

## Follow-ups

- None. KI-ui-ux-polish-2 was already fixed by `8813731`; task-doc-updates closes it.
