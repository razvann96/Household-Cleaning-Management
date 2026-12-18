---
task: known-issue-cleanup
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: known-issue-cleanup
roadmap_item: new
---

# Scope: Known-issue cleanup (long names, stale "Saved.", delete focus, update snackbar, empty onboarding)

## Goal

Close five open web known issues: long room and appliance names end in "…", the Away section no longer shows an old "Saved.", focus returns to the ⋮ after a cancelled chore delete, the update snackbar can be dismissed, and a new user facing an empty template catalog sees what to do.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A long room name on a Rooms card title is cut with "…" and its `title` attribute holds the full name (KI-ui-ux-polish-1, TD-ui-ux-polish-F1) | Given a room with a 60-character name at 360 px, when Rooms renders, then the name ends in "…" inside the card, the icon stays visible and `title` equals the full name. |
| R2 | A long appliance name on a Room page chip is cut with "…" and its `title` attribute holds the full name; the chip still opens its menu (KI-appliances-crud-ui-1) | Given an appliance with a 60-character name at 360 px, when the Room page renders, then the chip fits the page width, ends in "…", has the full name as `title`, and a tap opens Rename/Delete. |
| R3 | Settings › Away: pressing Save or Clear hides an earlier "Saved." and an earlier save/clear failure before the new check (KI-vacation-mode-ui-1) | Given "Saved." shown after a save, when a 91-day range is typed and Save is pressed, then only the field error shows and "Saved." is gone. |
| R4 | After Cancel or Escape in the chore delete dialog, focus returns to the ⋮ button that opened it (KI-ui-known-issue-fixes-1) | Given the delete dialog opened from a row's ⋮, when Cancel is pressed or Escape is hit, then the focus is on that row's ⋮. |
| R5 | A confirmed delete keeps the existing focus move to the neighbour ⋮ or Add chore (ui-known-issue-fixes R5) | Given a successful delete, when the dialog closes, then the focus follows the existing rule, not R4. |
| R6 | The update snackbar has a translated "Later" action (Romanian, English) that closes it without reloading (KI-pwa-install-3, TD-pwa-install-F2) | Given a waiting new version, when "Later" is pressed, then the snackbar closes and no reload happens. |
| R7 | The service worker's navigation fallback skips Firebase Hosting's reserved `/__/` paths as well as `/api/` (TD-pwa-install-F1) | Given the built worker config, when it is read, then `navigateFallbackDenylist` matches `/__/auth/handler` and `/api/x`, and not `/rooms`. |
| R8 | Onboarding with an empty template list shows a translated empty state, "No home templates are available yet.", plus a hint that the user can join a household through an invite link (KI-onboarding-ui-1) | Given `GET /catalog/templates` answers `[]`, when Onboarding renders, then the empty-state message and the invite hint show in the chosen language and no template cards or create form show. |

## Out of scope

- KI-ui-ux-polish-2 (bullet before Room page chore rows): already fixed by commit `8813731` (`plain-list`, 2026-12-13); task-doc-updates closes it.
- A Vuetify tooltip on truncated names; a retry button on the empty onboarding state; a hint about `seed:catalog` (developer text, VUE-5).
- Firebase Hosting rewrites for `/__/` (belongs to `deploy`); any API change.
- Other open known issues (dev-only, test flakiness, deploy-dependent).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| R1/R2: ellipsis + native `title` | small; hover shows the full name | `title` is not shown on touch (full name is on the Room page and in Rename) | chosen (user) |
| R1/R2: ellipsis only | smallest | no way to read the name on the card | rejected |
| R1/R2: `v-tooltip` | styled | heavier; conflicts with the chip's tap-to-open menu | rejected |
| R8: message + invite hint | tells a stuck user a way forward | new i18n text | chosen (user) |
| R8: message + Try again | recovers once the catalog is seeded | a reload already does that | rejected |
| R8: message only | smallest | user still stuck | rejected |
| R7: regex `/^\/__\//` in `navigateFallbackDenylist` | the pattern used by other Firebase PWAs | — | chosen |

Sources:

- https://firebase.google.com/docs/hosting/reserved-urls
- https://www.github.com/gdg-x/hoverboard/blob/main/workbox.config.ts
- https://github.com/antfu/vite-plugin-pwa/issues/218
- https://codepen.io/nagasai/pen/oNgMzxq
- https://redirect.github.com/vuetifyjs/vuetify/issues/17344

## Constraints and assumptions

- Vue 3.5, Vuetify 4.3, vite-plugin-pwa (`registerType: "prompt"`); no new dependency.
- Texts in Romanian (default) and English; `docs/standards/` apply; touch targets stay 44 px (VUE-6).
- The delete dialog has no activator (`ChoreDeleteDialog.vue`), so the Room page restores the focus itself.

## Impact

- Code areas touched: `RoomsView.vue`, `RoomView.vue`, `AwayPeriodSettings.vue`, `RoomChores.vue` / `ChoreRow.vue` / `ChoreDeleteDialog.vue`, `UpdateSnackbar.vue`, `vite.config.js`, `OnboardingView.vue`, `i18n/locales/{install,onboarding}/*.json`, and their tests.
- Blast radius: low; web only, five independent small changes.
- Increment budget: fits, at the edge on files (about 60–100 production lines; 7 code files plus 4 i18n JSON files, about 11, if R4 needs only `RoomChores.vue`).

## Split and placeholders

None.

## Follow-ups

- None

## Open questions

- None
