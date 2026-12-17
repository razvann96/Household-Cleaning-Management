---
task: room-freshness-tiles
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Room freshness tiles

## Summary

A pure helper `web/src/freshness.js` turns a list of chores into a freshness % and level (due-state score weighted by importance). `RoomsView.vue` uses it once per render for each room and for all chores of the household: each room card gets a "% · level" line and a light level tint, and a new `HomeFreshness.vue` sheet above the cards shows the home's % and level and how many rooms need attention. No API change; nothing shows until the chores are loaded.

## Context

- `web/src/views/RoomsView.vue`: loads rooms and chores; `needs` (computed, keyed by room, `{}` until `chores.state === "loaded"`) drives the overdue / today line and edge; this task follows the same pattern.
- `web/src/stores/chores.js`: `chores` (all of the household), `byRoom(roomId)`, `state`. Each chore carries `due` (`overdue` | `today` | `upcoming` | null) and `importance` (1–3); the spec fixtures often have neither, hence `?? null` / `?? 2`.
- `node_modules/vuetify/.../VCard.css`: elevated cards paint `rgb(var(--v-theme-surface))` and text in `on-surface` at `--v-high-emphasis-opacity` (0.87 light, 1 dark); `.v-card-subtitle` adds `opacity: var(--v-card-subtitle-opacity, var(--v-medium-emphasis-opacity))` (0.6 / 0.7). Vuetify's CSS is in `@layer vuetify-components`.
- `web/src/styles/utilities.css`: global, unlayered utility classes (win over Vuetify's layered rules).
- `web/src/plugins/__tests__/vuetify.spec.js`: `describe.each(CHOICES)` over 3 palettes × 2 modes, with `rgbOf`, `contrast`, `over`; the R8 check goes there.
- `web/src/i18n/index.js`: Romanian 4-form plurals ("zero | one | few | other", "other" takes "de"); `locales.spec.js` checks the RO / EN key parity.
- One-line contrast check (light): `on-surface` × 0.87 × 0.6 (subtitle) on a 12 % tint over white is 4.1:1 (< 4.5); at 0.87 it is 13.6:1. Dark: ≥ 7:1 either way. So tinted cards raise the subtitle to full (high-emphasis) opacity.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/freshness.js` | create | pure helper: `scoreOfDue`, `levelOf`, `freshnessOf` (JS-8) |
| 2 | `web/src/components/HomeFreshness.vue` | create | the whole-home sheet: title, "% · level", rooms-needing-attention count |
| 3 | `web/src/views/RoomsView.vue` | modify | computes the freshness; card line and tint class; renders `HomeFreshness` |
| 4 | `web/src/styles/utilities.css` | modify | `.fresh-tint` and the three level classes |
| 5 | `web/src/i18n/locales/rooms/en.json` | modify | `rooms.freshness.*` |
| 6 | `web/src/i18n/locales/rooms/ro.json` | modify | `rooms.freshness.*`, 4-form Romanian plural |
| 7 | `web/src/__tests__/freshness.spec.js` | create | T1–T4 |
| 8 | `web/src/views/__tests__/RoomsView.spec.js` | modify | T5–T7 (new `it`s only; existing ones unchanged) |
| 9 | `web/src/i18n/__tests__/index.spec.js` | modify | T8 |
| 10 | `web/src/plugins/__tests__/vuetify.spec.js` | modify | T9 |

## Steps

### Step 1. Helper `web/src/freshness.js`

Three named exports; no imports. The level comes from the rounded %, so a card never reads "80 % · Okay". `Object.hasOwn` keeps an unexpected `due` such as `"toString"` unscored (as `applyTheme`, D190).

```js
const DUE_SCORES = { upcoming: 1, today: 0.5, overdue: 0 };

// 1, 0.5 or 0 by due state; null for an unscheduled chore, which does not count (R1, R3).
export const scoreOfDue = (due) =>
  Object.hasOwn(DUE_SCORES, due ?? "") ? DUE_SCORES[due] : null;

export const levelOf = (percent) =>
  percent >= 80 ? "fresh" : percent >= 50 ? "okay" : "attention";

// Importance-weighted average (1–3, missing → 2) of the scheduled chores; null when none is scheduled (R2, R3).
export function freshnessOf(chores) {
  let total = 0;
  let weights = 0;
  for (const chore of chores) {
    const score = scoreOfDue(chore.due);
    if (score !== null) {
      const weight = chore.importance ?? 2;
      total += score * weight;
      weights += weight;
    }
  }
  if (weights === 0) {
    return null;
  }
  const percent = Math.round((100 * total) / weights);
  return { percent, level: levelOf(percent) };
}
```

### Step 2. Tint classes in `utilities.css`

Global, because the room cards and the home sheet share them; unlayered, so they win over `.v-card--variant-elevated`'s background. `color-mix` with `surface` keeps the tint opaque over the card colour (a bare `rgba(..., 0.12)` would sit over the page background, which the R8 test does not model). Vuetify's own card CSS already uses `color-mix`.

```css
/* Freshness tint: 12 % of the level's status colour over the surface (D173). The text carries the level. */
.fresh-tint {
  background: color-mix(in srgb, rgb(var(--fresh-color)) 12%, rgb(var(--v-theme-surface)));
  --v-card-subtitle-opacity: 1; /* medium emphasis on the tint is 4.1:1 in light; full keeps AA (R8) */
}
.fresh-fresh { --fresh-color: var(--v-theme-success); }
.fresh-okay { --fresh-color: var(--v-theme-warning); }
.fresh-attention { --fresh-color: var(--v-theme-error); }
```

### Step 3. Messages (VUE-5)

Under `rooms.freshness` in both files (keys identical):

| Key | en | ro |
| --- | --- | --- |
| `score` | `{score} % · {level}` | `{score} % · {level}` |
| `none` | `No scheduled chores` | `Nicio treabă programată` |
| `levels.fresh` / `okay` / `attention` | `Fresh` / `Okay` / `Needs attention` | `Proaspătă` / `În regulă` / `Necesită atenție` |
| `home` | `Whole home` | `Toată casa` |
| `attention` | `No rooms need attention \| {n} room needs attention \| {n} rooms need attention` | `Nicio cameră nu necesită atenție \| {n} cameră necesită atenție \| {n} camere necesită atenție \| {n} de camere necesită atenție` |

A literal `{score} %` (not `Intl` percent), so both languages read "25 %" as R5 states.

### Step 4. `HomeFreshness.vue` (VUE-1)

- Props: `freshness` (`{ percent, level }`, required), `attention` (Number, required).
- Template: `<v-sheet tag="section" rounded="lg" border :class="['pa-4 mb-4 fresh-tint', `fresh-${freshness.level}`]" aria-labelledby="home-freshness-title" data-testid="home-freshness">` with an `<h2 id="home-freshness-title" class="text-h6 mb-2">` (as the settings sections) (`rooms.freshness.home`), a `<p class="font-weight-medium">` with the score text and a `<p>` with `t("rooms.freshness.attention", attention)`.
- A `v-sheet`, not a `v-card`: it is not a link, and the existing specs select the room cards as `.v-card` and the links as `a`.
- Score text: `t("rooms.freshness.score", { score: freshness.percent, level: t(`rooms.freshness.levels.${freshness.level}`) })`.

### Step 5. `RoomsView.vue`

1. Import `freshnessOf` and `HomeFreshness`.
2. Add a computed next to `needs`, same guard (R7):

```js
// Room and home freshness, once per render; null until the chores are loaded (R7).
const freshness = computed(() => {
  if (chores.state !== "loaded") {
    return null;
  }
  const byRoom = Object.fromEntries(
    rooms.rooms.map((room) => [room.id, freshnessOf(chores.byRoom(room.id))]),
  );
  return {
    byRoom,
    home: freshnessOf(chores.chores), // over all scheduled chores, not an average of rooms (R6)
    attention: Object.values(byRoom).filter((room) => room?.level === "attention").length,
  };
});
```

3. A `scoreText(value)` function building the `rooms.freshness.score` message (as in Step 4).
4. Template: wrap the `v-row` in `<template v-else>`; before the row, `<HomeFreshness v-if="freshness?.home" :freshness="freshness.home" :attention="freshness.attention" />`.
5. Card `:class` becomes an array: the existing `need-*` class plus, when `freshness?.byRoom[room.id]`, `fresh-tint` and `fresh-<level>`. The `need-*` edge stays.
6. After the need line, `<v-card-text v-if="freshness" class="pt-0" data-testid="room-freshness">`: `scoreText(...)` when the room has a score, else `t("rooms.freshness.none")` (R3).

Decisions on gaps in the scope:
- The home sheet is hidden when the household has no scheduled chore at all (nothing to score; each card already says "No scheduled chores").
- Zero rooms needing attention shows the zero form "No rooms need attention".

## Interfaces and data

UI and signatures as in Steps 1, 4 and 5; no API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/freshness.spec.js` | `scoreOfDue`: upcoming 1, today 0.5, overdue 0; null and undefined → null | R1, R3 | new |
| T2 | same | `freshnessOf`: overdue imp 3 + upcoming imp 1 → 25 %; overdue without importance + upcoming imp 1 → 33 % (missing = 2) | R2 | new |
| T3 | same | `freshnessOf` of chores all `due: null`, and of `[]` → null | R3 | new |
| T4 | same | `levelOf` 80, 79, 50, 49 → fresh, okay, okay, attention; `freshnessOf` returns the level of its rounded % (overdue + two upcoming, all imp 2 → `{ percent: 67, level: "okay" }`) | R4 | new |
| T5 | `web/src/views/__tests__/RoomsView.spec.js` | room a (overdue imp 3, upcoming imp 1): `room-freshness` reads "25 % · Needs attention", classes `fresh-tint` and `fresh-attention`; room b (one chore `due: null`): "No scheduled chores", no `fresh-tint` | R5, R3 | new |
| T6 | same | room a: two upcoming imp 2; room b: one overdue imp 2 → `home-freshness` contains "Whole home", "67 % · Okay" (weighted over all chores, not 50) and "1 room needs attention" | R6 | new |
| T7 | same | the chores path rejects (`ApiError(500)`), rooms resolve: both cards listed, no `room-freshness`, no `home-freshness`, no `fresh-tint` | R7 | new |
| T8 | `web/src/i18n/__tests__/index.spec.js` | Romanian: `t("rooms.freshness.attention", 20)` → "20 de camere necesită atenție"; 1 → "1 cameră necesită atenție" (added to the existing Romanian-plural test) | R8 | existing, extended |
| T9 | `web/src/plugins/__tests__/vuetify.spec.js` | in `describe.each(CHOICES)`, as sketched below (`.v-card-text` is at opacity 1, so the card text is `on-surface` at high emphasis) | R8 | new |


```js
it("keeps the card text readable on each freshness tint", () => {
  const { variables } = theme.computedThemes.value[choice.mode];
  const surface = rgbOf(colors.surface);
  const low = ["success", "warning", "error"].filter((role) => {
    const tint = over(rgbOf(colors[role]), surface, 0.12);
    const text = over(rgbOf(colors["on-surface"]), tint, Number(variables["high-emphasis-opacity"]));
    return contrast(text, tint) < 4.5;
  });

  expect(low).toEqual([]);
});
```

Existing tests to run again: all of `RoomsView.spec.js` (its `.v-card`, `a` and Romanian "de" checks must still pass), `locales.spec.js` (key parity), the whole web suite; `e2e` once (its Rooms step counts `a[href^="/rooms/"]`, which the non-link home sheet does not change).

Commands:
- `npm --prefix web run test:unit -- --run` (the API is unchanged; `npm --prefix api test` is not needed)
- `npm --prefix web run lint`, `npm --prefix web run build`
- Manual (TEST-8; jsdom does not apply CSS): `npm --prefix api run dev` and `npm --prefix web run dev` with the emulators and seeded chores; on Rooms, in Teal, Sage and Lavender, light and dark: each scored card shows the green / amber / red tint matching its level text, the subtitle is fully opaque on tinted cards, the hover overlay still shows, the home sheet sits above the cards; an unscheduled room has no tint.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

## Size

- Production code: about 150 changed lines in 6 files (helper ~30, `HomeFreshness.vue` ~35, `RoomsView.vue` ~35, `utilities.css` ~12, messages ~20 each); new runtime dependencies: none
- Increment budget: fits

## Risks

- Tint hides the card's hover / focus overlay: Vuetify draws the overlay in a child `.v-card__overlay`, not in `background`; check in the manual run.
- Untinted room cards keep the medium-emphasis subtitle at about 4.3:1 in light (pre-existing, not changed here): note it in `dev-log.md` for `docs/KNOWN_ISSUES.md`.
- Score line plus need line on one card may feel busy: both are short single lines; the need line keeps its meaning (which chores), the score summarises.

## Changes since the previous version

—
