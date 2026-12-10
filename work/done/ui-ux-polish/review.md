---
task: ui-ux-polish
artifact: review
round: 1
plan_version: 1
reviewed_commit: c41ecfc    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: ui-ux-polish, round 1

## Reviewed

- `git diff main...c41ecfc`: 24 files, +836 / -18 lines (production: 12 files incl. `package.json` and the lock)
- build: built; test: 270 passed, 0 failed (37 web spec files; API untouched); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `975c143` | 1. Dependency | conforms; `@mdi/js` `^7.4.47`, the task's one runtime dependency |
| 2 | `aa0d685` | 2. Global icon set | conforms; T2 lands with increment 3, as logged |
| 3 | `3897e99` | 3. `icons.js` | conforms; names and keys match the plan table; `Object.hasOwn` guard tested with `"constructor"`; see F2 |
| 4 | `02e79f0` | 4. `BasePage` icon | conforms; `h1` text stays the title (T4) |
| 5 | `3d20daa` | 5. `BaseState` | conforms; single root keeps `role`; spinner as the loading icon, as the critique accepted |
| 6 | `594fe9c` | 6. `RoomsView` + 9. Texts | conforms; texts moved into this commit (justified: each commit passes its tests); see F1, F3 |
| 7 | `e9defaa` | 7. `RoomView` and `RoomChores` | conforms |
| 8 | `4f45903` | 8. `ChoreRow` and `PlanRow` | conforms; bare `icon` became `:icon` (critique suggestion); `aria-label`s and 44 px size kept |

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | minor | `web/src/views/RoomsView.vue:95` | `v-card-title` is now `d-flex`; its `text-overflow: ellipsis` and `nowrap` no longer truncate the name, which is an anonymous flex item: a long room name is clipped at the card edge without "…" | VUE-6 | wrap the name in `<span class="text-truncate">` (the title keeps `min-width: 0`) |
| F2 | nit | `web/src/icons.js:51,63,81` | `ROOM_ICONS`, `APPLIANCE_ICONS`, `ACTION_ICONS` are exported but no file imports them (T1 goes through `iconOf` and the catalog) | JS-6 | drop the `export` on the three maps |
| F3 | nit | `web/src/i18n/locales/rooms/ro.json:12` | Romanian needs "de" from 20 on ("20 de întârziate"); the two-form plural gives "20 întârziate". Same pattern as the existing `card.chores` key | VUE-5 | optional: a third form with a custom RO plural rule, for all `card.*` keys together |

Checked and fine: `needs` computed once per render and empty until the chores are loaded; class binding yields `null`/`undefined` without a tone; `DUE_ICONS.upcoming` is `undefined`, so no chip icon; decorative `v-icon`s get `aria-hidden` from Vuetify (asserted in T7); no `mdi-` class strings left; component icons (`svgIcon`, check-off checkbox) unaffected (T8); no security-relevant change (no input, no API, no `v-html`).

## Previous findings

— (round 1)

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (none needed)
- Accepted as debt in this review: F1 (task-testing checks it at 360 px; fix in a later round or record in `TECH_DEBT.md`), F2, F3

## Decision

Approved: continue with task-testing.
