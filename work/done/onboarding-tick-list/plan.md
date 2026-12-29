---
task: onboarding-tick-list
artifact: plan
version: 2
scope_version: 1
answers_critique_round: 1
---

# Plan: Untick rooms, appliances and chores on the onboarding page

## Summary

After a template is picked, a collapsed "Customise" panel shows a `v-treeview` of that template's rooms, appliances and chores, all ticked. The user unticks what they do not want; Create sends `exclude` built from the unticked items only. The tree comes from `GET /api/catalog/templates/:id`, with names from the web locale files and IDs built by a pure helper that follows `buildRooms`/`buildChores`. Web only; the API already accepts `exclude`.

## Context

- `api/src/catalog/build.js`: IDs. Room: `roomType`, then `roomType-2`, `-3` for repeats, in template order. Chore: `<roomId>--<catalogChoreId>`. Appliance exclusion: `{ roomId, type }`. Dropping a room or appliance drops its chores (cascade).
- `api/src/catalog/templates.js`: template document `{ roomTypes, rooms: [{ roomType, chores: [{ id }], appliances: [{ appliance, chores: [{ id }] }] }] }`. Room chores first, then each appliance's.
- `web/src/views/OnboardingView.vue`: `choose()`, `submit()` (`household.create(body)`, the store posts the body unchanged, so no store change), `message` for a failed create.
- `web/src/i18n/locales/catalog/*.json`: `catalog.roomTypes`, `catalog.appliances`, `catalog.chores` names. `onboarding/*.json`: where the new strings go (VUE-5). Romanian plural forms: 4-form `zero | one | few | other`, as `onboarding.rooms`.
- `web/src/apiErrors.js` (`reasonOf`), `BaseState.vue` (error with reason), existing `onboarding.retry` key.
- `web/src/views/__tests__/OnboardingView.spec.js`: `get` is mocked to answer the templates list for every path.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/onboardingTree.js` | create | Pure helper: `buildTree`, `excludeOf`, `countKept` |
| 2 | `web/src/components/OnboardingTickList.vue` | create | Collapsed panel: loads the template, shows the treeview, count, error and Retry; emits `change` |
| 3 | `web/src/views/OnboardingView.vue` | modify | Mounts the panel under the name field, sends `exclude`, disables Create with no room |
| 4 | `web/src/i18n/locales/onboarding/en.json`, `ro.json` | modify | `onboarding.customise.*` strings |
| 5 | `web/src/__tests__/onboardingTree.spec.js` | create | Helper tests, ID parity with the API |
| 6 | `web/src/components/__tests__/OnboardingTickList.spec.js` | create | Panel tests |
| 7 | `web/src/views/__tests__/OnboardingView.spec.js` | modify | Route `get` by path; request-body tests |

## Steps

### Step 1. The helper `web/src/onboardingTree.js`

No Vue import (JS-8: pure, easy to test).

- `buildTree(template, name)`: `name = { room(type, n), appliance(type), chore(id) }` gives titles (`n` is the room's 1-based number among rooms of its type). Returns room nodes `{ id: "room:<roomId>", roomId, title, children }`. Children: the room's own chore nodes first, then one appliance node per appliance `{ id: "appliance:<roomId>/<type>", roomId, type, title, children: chores }`. Chore node: `{ id: "<roomId>--<choreId>", title }`. Node IDs are unique, also when an appliance (windows) is in several rooms. Room IDs: same counter as `buildRooms` (R2).
- `allIds(tree)`: every node ID, the initial selection.
- `excludeOf(tree, selected)` (R3, R4): with `selected` a Set of node IDs, a node counts as ticked when it or any descendant is selected (the classic strategy omits a partly ticked parent, so a parent is unticked only when nothing under it is selected). Walk top-down; an unticked room goes to `rooms` and its subtree is not visited; else an unticked appliance goes to `appliances` as `{ roomId, type }` and its chores are skipped; else each unticked chore goes to `chores`. Returns `null` when all three lists are empty, else only the non-empty lists:

```js
export function excludeOf(tree, selected) {
  const ticked = (node) =>
    selected.has(node.id) || (node.children ?? []).some(ticked);
  const exclude = { rooms: [], appliances: [], chores: [] };
  for (const room of tree) {
    if (!ticked(room)) { exclude.rooms.push(room.roomId); continue; }
    for (const child of room.children) {
      if (!ticked(child)) {
        if (child.type) exclude.appliances.push({ roomId: room.roomId, type: child.type });
        else exclude.chores.push(child.id);
      } else if (child.type) {
        exclude.chores.push(...child.children.filter((c) => !ticked(c)).map((c) => c.id));
      }
    }
  }
  const kept = Object.entries(exclude).filter(([, list]) => list.length);
  return kept.length ? Object.fromEntries(kept) : null;
}
```

- `countKept(tree, exclude)` (R5): `{ rooms, chores }` of the household the `exclude` would create: rooms not listed, chores of those rooms not dropped by `exclude.chores` or by an excluded appliance. Counting from the same `exclude` the POST sends keeps the header and the result the same.

### Step 2. The component `OnboardingTickList.vue`

Props: `templateId`. Emits `change` with `{ exclude, rooms }` (`rooms` = kept room count, `null` while there is no tree). Local state: `state` (`loading | loaded | error`), `reason`, `tree`, `selected` (array, v-model of the treeview).

- On mount, `load()`: `get(\`/catalog/templates/${templateId}\`)`, then `buildTree`, `selected = allIds(tree)`, `state = "loaded"`. A failure sets `state = "error"` and `reason = reasonOf(error)`. A load counter drops an answer that arrives after a Retry or unmount. While `loading` or `error`, the component emits `{ exclude: null, rooms: null }`, so Create works with the whole template (R8).
- The parent gives the component `:key="selected"` (the template ID), so picking another template remounts it: new load, all ticked (R7). The panel is not hidden while loading; the load starts when the template is picked (R1).
- Template: one `v-expansion-panels` (collapsed) with `v-expansion-panel`; the title shows `t("onboarding.customise.title")` and, when loaded, the count (R5). The text is one `count` message `{rooms}, {chores}` whose two parts are `t("onboarding.customise.rooms", rooms)` and `t("onboarding.customise.chores", chores)`. The body shows `BaseState` loading, or the error (`onboarding.customise.error` with `reason`) and a `v-btn` Retry (`onboarding.retry`, `min-height="44"`), or `v-treeview` with `v-model:selected="selected"`, `:items="tree"`, `select-strategy="classic"`, `selectable`, `item-value="id"`, `item-title="title"`, `open-on-click`, `data-testid="tick-tree"`.
- A `watch` on `selected` (immediate, only when loaded) emits `change` with `excludeOf(tree, new Set(selected))` and `rooms` from `countKept`.
- Titles are computed with `t`, so a language switch relabels the tree; `name.room` is the room type's name, plus `onboarding.customise.roomN` (`{name} {n}`) for `n > 1`.
- Under 200 lines (VUE-1).

### Step 3. `OnboardingView.vue`

- `const tick = ref({ exclude: null, rooms: null })`; `choose()` resets it to that value (the new panel will emit again).
- In the form, after the name field and before Create: `<OnboardingTickList :key="selected" :template-id="selected" @change="tick = $event" />`.
- `noRoom = computed(() => tick.value.rooms === 0)`. Create gets `:disabled="noRoom"`; a `<p v-if="noRoom" role="status">` shows `onboarding.customise.noRoom` (R6).
- `submit()`: also returns early when `noRoom`; the body spreads `...(tick.value.exclude && { exclude: tick.value.exclude })` (R3, R4).
- R9: a 400 with `fields.exclude` already falls to the general `onboarding.error.create` branch (only `fields.name` is handled apart); add a comment there, no code. Pinned by a test.

### Step 4. Strings

`onboarding.customise`: `title` ("Customise" / "Personalizează"), `count` ("{rooms}, {chores}"), `rooms` and `chores` as plural messages (RO 4 forms, `{n}`), `roomN` ("{name} {n}"), `noRoom` ("Keep at least one room." / "Păstrează cel puțin o cameră."), `error` ("The rooms and chores could not be loaded. The whole home is created." plus the reason, in RO too). Both locale files get the same keys (an existing locale test compares key sets).

## Interfaces and data

UI only. Request body of `POST /api/households` gains optional `exclude: { rooms?: string[], appliances?: { roomId, type }[], chores?: string[] }` (API shipped in `onboarding-exclusions`); absent when nothing is unticked. No data model, configuration or dependency change; `v-treeview` is in Vuetify 4.3.6.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `onboardingTree.spec.js` | ID parity without the Admin SDK: the test imports only `api/src/catalog/catalog.json` and `api/src/catalog/templates.js` (`buildTemplateDocument`, no imports), builds the house template document and the tree, and asserts the exact IDs: 11 rooms, `bedroom` and `bedroom-2`, and `kitchen--<choreId>` for every catalog chore of the kitchen (expected IDs written in the test, not computed by the helper). `api/src/catalog/build.js` is not imported (it pulls in `firebase-admin`) | R2 | new |
| T2 | `onboardingTree.spec.js` | `excludeOf`: all selected gives `null`; room unticked gives only the room; a chore unticked under a ticked room gives only the chore; an appliance with all chores unticked gives one appliance entry | R3, R4 | new |
| T3 | `onboardingTree.spec.js` | `countKept` drops a room and its chores, an appliance's chores and single chores | R5 | new |
| T4 | `OnboardingTickList.spec.js` | The panel loads the template of the picked ID, lists the 11 house rooms ticked, named in RO and EN | R1 | new |
| T5 | `OnboardingTickList.spec.js` | A failed load shows the error with a reason and Retry; Retry loads the tree | R8 | new |
| T6 | `OnboardingTickList.spec.js` | With all rooms unticked, `change` carries `rooms: 0` | R6 | new |
| T7 | `OnboardingView.spec.js` | Create after unticking `bedroom-2` and a kitchen chore posts `exclude: { rooms: ["bedroom-2"], chores: ["kitchen--<key>"] }`; the header count drops | R3, R5 | new |
| T8 | `OnboardingView.spec.js` | Nothing unticked, or the template load failing, posts no `exclude` | R4, R8 | new |
| T9 | `OnboardingView.spec.js` | All rooms unticked: Create disabled and the hint visible | R6 | new |
| T10 | `OnboardingView.spec.js` | house, untick, studio, house again: all ticked, two template loads | R7 | new |
| T11 | `OnboardingView.spec.js` | An `ApiError` 400 with `fields.exclude`: the create message is shown, no navigation | R9 | new |
| T12 | `OnboardingView.spec.js`, `i18n` specs | Existing tests still pass; `get` is mocked by path (the list for `/catalog/templates`, a small template for `/catalog/templates/:id`): only the `get` mock factory and the assertions that count `get` calls change | all | existing, edited |

Clicking a treeview checkbox in jsdom: set `selected` on the `v-treeview` component (`findComponent`) with `setValue`, as the checkbox clicks are a Vuetify test concern. T1 reads two repository files (`catalog.json`, `templates.js`), which TEST-5 allows (no external service); if Vitest refuses a path outside `web/`, the developer reports it rather than importing `build.js`.

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. No API change, so the API tests are not rerun. The `e2e` journey is unchanged: its template pick has no unticked items.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

Known cost, not a placeholder: the two ID rules live in the API and in `onboardingTree.js`; T1 pins them together.

## Size

- Production code: about 230 changed lines in 4 files (`onboardingTree.js` ~70, `OnboardingTickList.vue` ~120, `OnboardingView.vue` ~20, locales ~20); new runtime dependencies: none
- Increment budget: fits (files and lines under the limits; locale files are 2 of the 4 counted)

## Risks

- `v-treeview` `classic` strategy: a partly ticked parent is missing from `selected`, which `excludeOf` handles by looking at descendants; T2 covers it, and the developer checks the real emitted values once in the browser, including that unticking every chore and appliance of a room makes `classic` show the room unticked, so the room is excluded (consistent with the tree).
- A template changed in the catalog between the page load and Create: the API answers 400 on `fields.exclude`; R9 shows the general error and the user retries.
- A stale answer after a quick template switch: the `:key` remount plus the load counter.
- ID drift between API and web: T1.

## Changes since the previous version

- C1: T1 no longer imports `api/src/catalog/build.js`; it builds the house template document from `catalog.json` and `templates.js` (both free of the Admin SDK) and asserts literal expected IDs.
- Suggestions taken: one `count` message with two plural parts; T12 names what changes in the `get` mock; the browser check covers the all-children-unticked case.
