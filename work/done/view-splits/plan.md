---
task: view-splits
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Split RoomView and TodayView into smaller components

## Summary

Move the appliance section of `RoomView.vue` into `RoomAppliances.vue` and the loaded plan list of `TodayView.vue` into `TodayPlanList.vue`. Both children are presentational: they render and emit; the views keep the stores' loading, the state branches, every dialog and every handler. The DOM stays the same (multi-root children, no wrapper element), so the existing specs pass unedited. VUE-1 drives the split.

## Context

- `web/src/views/RoomView.vue` (220 lines): lines 132–178 are the appliance section; the scoped `.appliance-chip` CSS (211–220) belongs to it; `freeTypes` and `label` are also used by the dialogs, which stay outside the state branches (room-view R7, comment at line 182).
- `web/src/views/TodayView.vue` (213 lines): lines 376–416 (`<template v-else>` with the summary, two `PlanRow` lists, "noneFits" and the Later panel); `PostponeDialog` stays outside the branches (R6 comment at line 418).
- `web/src/components/RoomChores.vue`: precedent for a Room section that reads a store itself and takes `room` as a prop.
- `web/src/components/PlanRow.vue`: emits `done` and `record(action)`.
- `web/src/applianceLabel.js`: `applianceLabel(appliance, { t, te })`, usable from the child.
- `.plain-list` is global (`src/styles/utilities.css`), so it works in the child.
- Specs `src/views/__tests__/RoomView.spec.js` and `TodayView.spec.js` mount the full tree, no stubs; they find elements by `data-testid` and dialogs by component.
- Tech debt: TD-realtime-other-pages-1 (`TODO` in `RoomView.vue`) and TD-freshness-elsewhere-1 are resolved by this task.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/RoomAppliances.vue` | create | heading, "no appliances" text, chips with Rename/Delete menu, Add button, chip CSS |
| 2 | `web/src/views/RoomView.vue` | modify | use `RoomAppliances`; drop the moved markup, CSS and the `TODO` line |
| 3 | `web/src/components/TodayPlanList.vue` | create | summary, chores list, "nothing fits", Later panel |
| 4 | `web/src/views/TodayView.vue` | modify | use `TodayPlanList`; drop `PlanRow`, `chores`, `later` |

## Steps

### Step 1. Create `RoomAppliances.vue`

- Header comment: "The appliance section of the Room page: the chips, their Rename/Delete menu and Add. The dialogs stay in RoomView so a chores reload does not close them (room-view R7)."
- Props: `room` (Object, required), `canAdd` (Boolean, default `false`). Emits: `add`, `rename(appliance)`, `delete(appliance)`.
- Script: `useI18n()` for `t, te`; `const label = (appliance) => applianceLabel(appliance, { t, te });`; imports `iconOf`, `UI_ICONS`.
- Template: copy lines 132–177 of `RoomView.vue` as they are (same classes, texts, `data-testid`s), as several root nodes (no wrapper, so the layout is unchanged). Replace only the handlers and the disabled binding:

```vue
<v-list-item ... data-testid="rename-appliance" @click="emit('rename', appliance)">
<v-list-item ... data-testid="delete-appliance" @click="emit('delete', appliance)">
<v-btn ... :disabled="!canAdd" data-testid="add-appliance" @click="emit('add')">
```

- Move the `<style scoped>` block (`.appliance-chip` and its `:deep(.v-chip__content)` rule) with its comments.

### Step 2. Use it in `RoomView.vue`

- Delete line 2 (`TODO(TD-realtime-other-pages-1)`), lines 132–178 and the `<style scoped>` block.
- Import `RoomAppliances`; keep `label`, `freeTypes`, `openForm`, `openDelete` (the dialogs need them).
- In the loaded branch, after `FreshnessLine`:

```vue
<RoomAppliances
  :room="room"
  :can-add="freeTypes.length > 0"
  @add="openForm()"
  @rename="openForm"
  @delete="openDelete"
/>
```

- The dialogs' `<template v-if="room">` stays where it is, outside the state branches (R3).

### Step 3. Create `TodayPlanList.vue`

- Header comment: "The loaded plan of Today: the summary, the chores that fit, 'nothing fits' and Later. Today handles the actions and holds the dialogs, so a refresh never closes them (R6)."
- No props: it reads `usePlanStore()` as `RoomChores` reads the chores store (VUE-2); it is rendered only when the plan is loaded and not away or empty, so `plan.plan` is set.
- Emits: `done(chore)`, `record(chore, action)`.
- Script: `chores` and `later` computeds moved from `TodayView` (`plan.plan?.chores ?? []`, `plan.plan?.later ?? []`).
- Template: the content of `TodayView.vue` lines 377–415 as it is (multi-root, no wrapper), with the row events forwarded:

```vue
<PlanRow
  v-for="chore in chores"
  :key="chore.id"
  :chore="chore"
  :pending="plan.isPending(chore.id)"
  @done="emit('done', chore)"
  @record="(action) => emit('record', chore, action)"
/>
```

(the same for the Later list).

### Step 4. Use it in `TodayView.vue`

- Replace the import of `PlanRow` with `TodayPlanList`; remove the `chores` and `later` computeds; `empty` reads the plan directly:

```js
const empty = computed(
  () => !plan.plan?.chores?.length && !plan.plan?.later?.length,
);
```

- Replace lines 376–416 with:

```vue
<TodayPlanList
  v-else
  @done="(chore) => onRecord(chore, 'done')"
  @record="onAction"
/>
```

- `onRecord`, `onAction`, `PostponeDialog`, `RoomCheckoffDialog` and `TodayNotice` stay unchanged and outside the branches.

### Step 5. Check

Run lint, test, build; then `wc -l` and the greps below.

## Interfaces and data

| Component | Props | Emits |
| --- | --- | --- |
| `RoomAppliances` | `room: Object` (required), `canAdd: Boolean` | `add`, `rename(appliance)`, `delete(appliance)` |
| `TodayPlanList` | none (reads the plan store) | `done(chore)`, `record(chore, action)` |

No data model, API, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/views/__tests__/RoomView.spec.js` | appliance chips, Rename/Delete menus, Add (disabled when no free type), dialogs open across a chores reload | R1, R3 | existing, unedited |
| T2 | `web/src/views/__tests__/TodayView.spec.js` | summary, rows, Done, ⋮ actions, Postpone dialog across a refresh, "nothing fits", Later | R2, R3 | existing, unedited |
| T3 | every other web and API test | nothing else changes | R3 | existing |

No new test: the scope excludes specs per component, and the view specs mount both children.

Commands:

- `npm --prefix web run test:unit -- --run` (and the full `test` once before the review)
- `npm --prefix api run lint && npm --prefix web run lint`: no output
- `npm --prefix web run build`: succeeds
- `wc -l web/src/views/RoomView.vue web/src/views/TodayView.vue`: about 170 and about 175 (R1: under 200; R2: under about 180)
- `grep -n "TODO(TD-realtime-other-pages-1)" web/src/views/RoomView.vue` and `grep -n "PlanRow" web/src/views/TodayView.vue`: no match
- `git diff --stat main -- web/src/views/__tests__`: empty (no test edited)

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | the task removes TD-realtime-other-pages-1 (its `TODO`) and resolves TD-freshness-elsewhere-1 | — |

## Size

- Production code: about 270 changed lines in 4 files (`RoomAppliances.vue` about 85 new, `TodayPlanList.vue` about 65 new, `RoomView.vue` about 70 removed and 10 added, `TodayView.vue` about 45 removed and 8 added); new runtime dependencies: none
- Increment budget: fits

## Risks

- A wrapper element would change the layout or a spec selector: the children are multi-root; their emits are declared, so no attribute fallthrough warning.
- A dialog moved into a child would unmount on a reload (room-view R7, today R6): every dialog stays in the view.
- `freeTypes` changing while the form dialog is open: unchanged, the dialog still gets `freeTypes` from the view (TD-appliances-crud-ui-F1 fix kept).
