---
task: known-issue-cleanup
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Known-issue cleanup (long names, stale "Saved.", delete focus, update snackbar, empty onboarding)

## Summary

Five small, independent web fixes: long room and appliance names end in "…" and keep the full name in `title` (R1, R2); the Away section resets "Saved." and the failure on every Save (R3); a cancelled chore delete returns the focus to its ⋮ (R4, R5); the update snackbar gets a "Later" action and the worker skips `/__/` (R6, R7); Onboarding shows an empty state with an invite hint (R8). No API change, no new dependency.

## Context

- `web/src/views/RoomsView.vue:95-98`: the card title is `d-flex` (icon + bare text), so the name is clipped without "…" (TD-ui-ux-polish-F1).
- `web/src/views/RoomView.vue:132-141`: the appliance chip is the `v-menu` activator; `.appliance-chip` already sets the 44 px height (VUE-6). The file is past VUE-1's 200 lines (TD-realtime-other-pages-1); this task adds only a few template/CSS lines.
- `web/src/components/AwayPeriodSettings.vue:90-98`: `save()` returns after `checkRange` without touching `saved`/`failure`; `send()` resets them only when a request goes out. `clear()` always calls `send()`, so it already resets them.
- `web/src/components/RoomChores.vue`: `openDelete` remembers `deletedIndex`; `focusAfterDelete` runs on `@deleted` (R5, D228). `rows` maps chore id → `ChoreRow`, which exposes `focusMenu()`. `ChoreDeleteDialog` has no activator; Cancel calls `close()`, Escape and outside click go through `v-dialog`'s `update:model-value`; both end as `deleteOpen = false`. On a confirmed delete the store drops the chore before `close()`, so after the next render the opener row is no longer in `rows`.
- `web/src/components/UpdateSnackbar.vue`: `needRefresh` is a writable ref from `useRegisterSW`; the comment promises a close-without-reload that does not exist (TD-pwa-install-F2, JS-5).
- `web/vite.config.js:40`: `navigateFallbackDenylist: [/^\/api\//]` (TD-pwa-install-F1).
- `web/src/views/OnboardingView.vue:118-150`: `loadState === "loaded"` with `templates = []` renders an empty `v-row`; `BaseState type="empty"` is the shared empty state.
- `docs/standards/vue.md`: VUE-5 (all text via i18n), VUE-6 (44 px targets, 360 px).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/views/RoomsView.vue` | modify | R1: truncated name span with `title`; icon does not shrink |
| 2 | `web/src/views/RoomView.vue` | modify | R2: truncated chip text with `title`; chip at most the row width |
| 3 | `web/src/components/AwayPeriodSettings.vue` | modify | R3: reset `saved` and `failure` at the start of `save()` |
| 4 | `web/src/components/RoomChores.vue` | modify | R4, R5: focus the opener's ⋮ when the dialog closes and its row still exists |
| 5 | `web/src/components/UpdateSnackbar.vue` | modify | R6: "Later" action; comment corrected |
| 6 | `web/vite.config.js` | modify | R7: deny `/^\/__\//` in the navigation fallback |
| 7 | `web/src/views/OnboardingView.vue` | modify | R8: empty state and invite hint |
| 8–9 | `web/src/i18n/locales/install/{en,ro}.json` | modify | R6: `install.update.later` |
| 10–11 | `web/src/i18n/locales/onboarding/{en,ro}.json` | modify | R8: `onboarding.empty`, `onboarding.emptyHint` |
| 12–16 | `RoomsView.spec.js`, `RoomView.spec.js`, `AwayPeriodSettings.spec.js`, `UpdateSnackbar.spec.js`, `OnboardingView.spec.js` | modify | tests T1–T8 |

## Steps

### Step 1. Room card name (R1)

In the `v-card-title`, give `v-icon` the class `flex-shrink-0` and wrap the name: `<span class="text-truncate" :title="room.name" data-testid="room-name">{{ room.name }}</span>`. A flex item with `overflow: hidden` (from `text-truncate`) may shrink below its content, so no `min-width: 0` is needed. The debt has no `TODO` in code; task-doc-updates closes TD-ui-ux-polish-F1.

### Step 2. Appliance chip name (R2)

Put the label in a span and the full name on the chip, so a hover anywhere on it shows it:

```vue
<v-chip v-bind="menu" class="appliance-chip" :title="label(appliance)" ...>
  <span class="text-truncate">{{ label(appliance) }}</span>
</v-chip>
```

```css
.appliance-chip {
  min-height: 44px; /* touch target (VUE-6) */
  max-width: 100%; /* a long name is cut with "…" inside the page width (R2) */
}
/* Vuetify's content box is an inline-flex item; it must shrink for the span to truncate. */
.appliance-chip :deep(.v-chip__content) {
  min-width: 0;
}
```

Check in the dev server at 360 px that the prepend icon stays and the chip ends in "…"; if `.v-chip__content` still overflows, add `overflow: hidden` to the same rule (record it in the dev log).

### Step 3. Away section reset (R3)

At the start of `save()`, after the `pending` guard and before `checkRange`, set `saved.value = false` and `failure.value = null` with a comment: an earlier result never shows next to a new field error (KI-vacation-mode-ui-1). `send()` keeps its own resets (Clear goes through it).

### Step 4. Focus after a cancelled delete (R4, R5)

In `RoomChores.vue`, remember the opener in `openDelete` (`let openerId = null; … openerId = chore.id;`) and watch the dialog:

```js
// Cancel, Escape or an outside click: the ⋮ that opened the dialog is still there (R4).
// After a delete its row is gone, so focusAfterDelete moves the focus instead (R5).
watch(deleteOpen, async (open) => {
  if (open) {
    return;
  }
  await nextTick();
  rows.get(openerId)?.focusMenu();
});
```

Import `watch` from `vue`. Keep `@deleted="focusAfterDelete"` unchanged. Order: on a confirmed delete the store has already dropped the chore when `close()` runs, so after `nextTick` the opener is not in `rows` and the watcher does nothing; a failed delete followed by Cancel focuses the opener (its row stays). No change to `ChoreDeleteDialog.vue` or `ChoreRow.vue`. Timing: Vuetify 4.3.6 `VDialog` returns the focus to its activator in a `watch(isActive)` after `nextTick`; this dialog has none, so the watcher above does the same at the same moment (as `focusAfterDelete` already does, D228).

### Step 5. Update snackbar "Later" (R6)

Add a second action before Reload: `<v-btn min-height="44" data-testid="update-later" @click="needRefresh = false">{{ t("install.update.later") }}</v-btn>`. Keep the template comment, now true ("Later closes it without a reload; the new version loads at the next visit"). Add `"later": "Later"` / `"later": "Mai târziu"` under `install.update`.

### Step 6. Worker denylist (R7)

`navigateFallbackDenylist: [/^\/api\//, /^\/__\//]`, with the comment extended: Firebase Hosting's reserved `/__/` paths (sign-in handler, init.json) are never answered with `index.html` (TD-pwa-install-F1).

### Step 7. Empty onboarding (R8)

Insert a branch between the error branch and `v-else`:

```vue
<template v-else-if="templates.length === 0">
  <BaseState type="empty" :message="t('onboarding.empty')" />
  <p class="text-center" data-testid="onboarding-invite-hint">
    {{ t("onboarding.emptyHint") }}
  </p>
</template>
```

Texts: en `"empty": "No home templates are available yet."`, `"emptyHint": "If someone already uses the app, ask them for an invite link to join their household."`; ro `"empty": "Încă nu sunt disponibile modele de locuință."`, `"emptyHint": "Dacă cineva folosește deja aplicația, cere-i un link de invitație ca să te alături gospodăriei lui."` ("link de invitație", "gospodărie" as in `invites/ro.json`). No template cards or create form render in this branch; the intro and the install card above stay (they do not depend on the templates).

### Step 8. Tests, lint, build

Write T1–T5, T7 and T8, run the commands below, then the manual checks M1–M3.

## Interfaces and data

- UI: Rooms card and Room page chip gain a `title` with the full name; the update snackbar gains "Later"; Onboarding gains an empty state with an invite hint.
- i18n keys: `install.update.later`, `onboarding.empty`, `onboarding.emptyHint` (ro, en).
- Configuration: the service worker's `navigateFallbackDenylist` gains `/^\/__\//`.
- No API, data model or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/views/__tests__/RoomsView.spec.js` | a 60-character room name: the name span has class `text-truncate` and `title` equal to the name; the room icon is still rendered | R1 | new |
| T2 | `web/src/views/__tests__/RoomView.spec.js` | a 60-character appliance name: the chip has `title` equal to the name, its text span has `text-truncate`; a click on the chip shows Rename and Delete | R2 | new |
| T3 | `web/src/components/__tests__/AwayPeriodSettings.spec.js` | save a period ("Saved." shows), then pick a 91-day range and Save: the field error shows, `away-saved` is gone, no second PATCH; then a failed save (500) shows `away-failure`, a 91-day range and Save hide it | R3 | new |
| T4 | `web/src/views/__tests__/RoomView.spec.js` | three chores, open Delete from the second row's ⋮, press Cancel: `document.activeElement` is that row's ⋮ | R4 | new |
| T5 | `web/src/views/__tests__/RoomView.spec.js` | same, closed by Escape: `window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))` (`VOverlay` listens on `window` while active), then `flushPromises()`: the dialog is closed and the focus is on that row's ⋮ | R4 | new |
| T6 | `web/src/views/__tests__/RoomView.spec.js` | the two existing focus-after-delete tests still pass unchanged | R5 | existing |
| T7 | `web/src/components/__tests__/UpdateSnackbar.spec.js` | with the mocked `needRefresh` ref true, a click on Later sets that ref to `false` and `updateServiceWorker` is not called | R6 | new |
| T8 | `web/src/views/__tests__/OnboardingView.spec.js` | `GET /catalog/templates` answers `[]`: the empty message and the invite hint show in English and in Romanian; no `template-*` card and no `household-name` field | R8 | new |

T4 and T5 may share one test (Cancel, then reopen and Escape) if that keeps it shorter.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run` (test), `npm --prefix api run lint && npm --prefix web run lint` (lint), `npm --prefix web run build` (build).

Checks without a test:

| ID | Check | Expected |
| --- | --- | --- |
| M1 (R7) | after the build, `grep -o 'denylist:\[[^]]*]' web/dist/sw.js` | `denylist:[/^\/api\//,/^\/__\//]`; `/^\/__\//` matches `/__/auth/handler`, not `/rooms` |
| M2 (R1, R2) | dev server, 360 px: a room and an appliance with 60-character names | the card title and the chip end in "…" inside the page, the icons stay, hover shows the full name, a tap on the chip opens Rename/Delete |
| M3 (R4) | real browser, keyboard: Tab to a row's ⋮, Enter, Delete, then Cancel; again with Escape | the focus ring is on that row's ⋮ (jsdom does not run Vuetify's focus trap) |

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 50 changed lines in 7 code files plus 4 i18n JSON files (11 files); new runtime dependencies: none
- Increment budget: fits on lines; at the file limit ("about 10"), as the scope accepted; the i18n files hold three keys each pair

## Risks

- Vuetify's dialog focus trap may pull the focus back after the watcher's `nextTick` in a real browser: the same timing as the existing `focusAfterDelete` (D228), which works; Vuetify's own return-focus runs at that moment too, so no fallback is planned; M3 checks it in a real browser, and a failure there goes back to planning.
- The chip CSS depends on Vuetify's `.v-chip__content` class: M2 checks the result at 360 px.
- `title` is not shown on touch devices: accepted in the scope; the full name is on the Room page title and in the Rename dialog.

## Changes since the previous version

—
