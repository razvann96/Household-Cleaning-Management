---
task: freshness-elsewhere
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Freshness on the Room page and Today

## Summary

The today-plan response gains `freshness: { percent, level } | null`, scored in the API over every chore of the household by a pure port of `web/src/freshness.js`. Today shows it as one tinted line, "Home: N % · level", linking to Rooms. The Room page shows the room's score, computed in the browser as on Rooms, under its Rename and Delete buttons. Both use one new component, `FreshnessLine.vue`, with the existing `.fresh-*` tints and `rooms.freshness.*` messages.

## Context

- `api/src/todayPlan.js`: `loadTodayPlan` already holds `dated`, every household chore with its `due`. That is the same list `GET /chores` returns, so Today's home score equals the Rooms home score. `buildPlan` has two returns (away and normal), so the field is added around its result, not inside it.
- `api/src/digest/run.js`: reads only `plan.chores`, so the new field is ignored (scope).
- `web/src/freshness.js` and `web/src/__tests__/freshness.spec.js`: the formula and its cases, which the API port mirrors.
- `web/src/stores/plan.js`: `fetchPlan` replaces the whole plan on `load()` and `refresh()` (after Done, Undo, room check-off and live updates), so the line follows without store changes. `drop()` keeps the old score until the refresh lands.
- `web/src/views/TodayView.vue` (215 lines, TD-realtime-today-F2) and `RoomView.vue` (203 lines): VUE-1 is already exceeded, so each view gets only an import and a tag.
- `web/src/styles/utilities.css`: `.fresh-tint` and `.fresh-<level>`, checked for contrast in `plugins/__tests__/vuetify.spec.js`. The line uses the card's default text colour (no `color` prop), so the existing check covers it (R8).
- `rooms/*.json` `rooms.freshness`: `score`, `none` and `levels` already exist in ro and en. Every locale file is loaded globally (`i18n/index.js`), so Today can use them.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/freshness.js` | create | pure `freshnessOf(chores)`, a port of the web helper (JS-8) |
| 2 | `api/src/todayPlan.js` | modify | add `freshness: freshnessOf(dated)` to the returned plan |
| 3 | `web/src/components/FreshnessLine.vue` | create | the tinted "N % · level" line; with `home`, prefixed "Home:" and linked to `/rooms`; without a score, "No scheduled chores" |
| 4 | `web/src/views/TodayView.vue` | modify | mount the home line on every loaded plan that has a score |
| 5 | `web/src/views/RoomView.vue` | modify | mount the room line under the buttons |
| 6 | `web/src/stores/plan.js` | modify | the comment on the plan's shape names `freshness` |
| 7 | `web/src/i18n/locales/rooms/en.json` | modify | `rooms.freshness.homeLine`: "Home: {score}" |
| 8 | `web/src/i18n/locales/rooms/ro.json` | modify | `rooms.freshness.homeLine`: "Casa: {score}" |

## Steps

### Step 1. API helper

Create `api/src/freshness.js` with the same content as `web/src/freshness.js`: `DUE_SCORES`, `scoreOfDue`, `levelOf` and `freshnessOf`, with the same weights (missing importance → 2), rounding (`Math.round`) and thresholds (80, 50). Export `freshnessOf`, `levelOf` and `scoreOfDue`, as the web module does. The header comment says the module mirrors `web/src/freshness.js` and that both must change together (D223).

### Step 2. The plan response

In `loadTodayPlan`, replace `return buildPlan({...})` with:

```javascript
// Over every chore of the household, not only the caller's plan: the same home score as Rooms.
return {
  ...buildPlan({ /* unchanged arguments */ }),
  freshness: freshnessOf(dated),
};
```

`buildPlan` and `plan.test.js` stay unchanged. The away return gets the field too (R3).

### Step 3. `FreshnessLine.vue`

Props:
- `freshness`: Object, default `null`, the `{ percent, level }` value from `freshnessOf` or the API.
- `home`: Boolean, default `false`.

Markup is a `v-card` with `flat`, `border`, `rounded="lg"`, `class="pa-3 mb-4"` and `data-testid="freshness-line"`. It has:
- with a score, the classes `fresh-tint` and `fresh-${freshness.level}`;
- with `home`, `:to="{ name: 'rooms' }"` and `min-height="44"` (VUE-6).

The text is a `font-weight-medium` line:

```javascript
const score = computed(() =>
  props.freshness &&
  t("rooms.freshness.score", {
    score: props.freshness.percent,
    level: t(`rooms.freshness.levels.${props.freshness.level}`),
  }),
);
// template: home ? t("rooms.freshness.homeLine", { score }) : score ?? t("rooms.freshness.none")
```

There is no icon and no `color` prop: the text carries the level, and the default text colour keeps the checked contrast (D223). The component stays under about 45 lines.

### Step 4. Today

In `TodayView.vue`, inside the loaded `v-else` branch, after the `plan-message` `v-alert` and before `<TodayAway>`, add:

```html
<!-- Every loaded plan, away and empty too; none without a scheduled chore (R4, R5). -->
<FreshnessLine v-if="plan.plan.freshness" :freshness="plan.plan.freshness" home />
```

It must come before `TodayAway`: placing it between `TodayAway` and the `BaseState v-else-if` would break the `v-if` chain. The error and loading branches never render it (R5). Add the import. That adds about 6 lines.

### Step 5. Room page

In `RoomView.vue`, right after the `d-flex` buttons `div`, add `<FreshnessLine :freshness="freshnessOf(chores.byRoom(room.id))" />`, and import `FreshnessLine` and `freshnessOf`. That adds about 4 lines. The chores store is already loaded in this branch, so a rename or a chore change updates the line through the store.

### Step 6. Messages and store comment

- Add `homeLine` inside `rooms.freshness`: "Home: {score}" in en and "Casa: {score}" in ro. `locales.spec.js` enforces key parity.
- Update the shape comment in `plan.js` to `{ day, budget, used, left, chores, later, away?, freshness }`.

## Interfaces and data

- `GET /api/households/:householdId/plan/today`, 200: the existing body plus `freshness: { percent: 0–100 integer, level: "fresh" | "okay" | "attention" } | null`, on both the normal and the away plan. Status codes, auth and the other fields are unchanged.
- No data model, configuration or dependency change.
- Decision for task-doc-updates: this amends D223 by computing the home score in the API too, for the today plan only. Rooms and the Room page still compute in the browser, and the two helpers must stay identical.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/freshness.test.js` | the web spec's cases: overdue importance 3 + upcoming importance 1 gives `{25, attention}`; missing importance counts 2 (33); the 80/50 splits and the level of the rounded % (67 gives okay) | R1 | new |
| T2 | `api/test/freshness.test.js` | only unscheduled chores, or none, give `null` | R2 | new |
| T3 | `api/test/plan-api.test.js` | a new test reads the plan of a second household (its own ID, seeded in `before`, TEST-4) with exactly the overdue importance 3 + upcoming importance 1 pair: `freshness` is `{ percent: 25, level: "attention" }`. The first test also asserts `{ percent: 40, level: "attention" }` for the shared seed, which shows the score covers chores outside the caller's plan (`upcoming`, `other-member`) | R1 | new + existing |
| T4 | `api/test/plan-api.test.js` | a third household whose chores all have `nextDueAt: null` gives `freshness: null` | R2 | new |
| T5 | `api/test/plan-away-api.test.js` | the away test also asserts `ro.body.freshness` is `{ percent: 50, level: "okay" }` (two chores due today) | R3 | existing, one assertion |
| T6 | `web/src/views/__tests__/TodayView.spec.js` | a plan with `freshness: { percent: 72, level: "okay" }` shows the line "Casa: 72 % · În regulă" with the `fresh-okay` class and an href to `/rooms`. The empty plan and the away plan (`away` set, no chores) show it too | R4, R8 | new |
| T7 | same | `freshness: null` shows no line, and the load error state shows none | R5 | new |
| T8 | same | the first GET answers 50 %, Done is posted and the refresh GET answers 75 %: the line reads 75 % without a remount | R6 | new |
| T9 | same, English test | the existing English test's plan gets a freshness value and checks "Home: 72 % · Okay" | R4, R8 | existing, one assertion |
| T10 | `web/src/views/__tests__/RoomView.spec.js` | room `a` with `{ ...CHORE, importance: 3 }` (overdue) and an upcoming chore of importance 1 reads "25 % · Needs attention" with `fresh-attention`. With `[{ ...CHORE, due: null }]` it reads "No scheduled chores" and has no tint | R7 | new |

Existing tests: `planOf` has no `freshness`, so every current Today test stays green. `RoomsView.spec.js`, `freshness.spec.js`, `vuetify.spec.js` (contrast) and `locales.spec.js` run unchanged.

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`, then `npm --prefix api run lint && npm --prefix web run lint` (no output), then `npm --prefix web run build`.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

`TodayView.vue` grows from 215 to about 221 lines, still under TD-realtime-today-F2. The development phase updates that entry's line count in `tech-debt.md` if needed.

## Size

- Production code: about 95 changed lines in 8 files (API helper about 30, `todayPlan.js` about 5, `FreshnessLine.vue` about 45, the views about 10, messages and comment about 4). New runtime dependencies: none.
- Increment budget: fits.

## Risks

- The two formula copies could drift. Mitigation: T1 mirrors the web spec's cases, and both module headers point at each other and at D223.
- A failed `refresh()` leaves the old score on Today until the next visit, which is the plan store's existing behaviour for the rows too.
- The Today and Rooms home scores could differ for a moment while one list is older than the other. Both come from the same chores and the same formula, so they agree after a reload.

## Changes since the previous version

None (version 1).
