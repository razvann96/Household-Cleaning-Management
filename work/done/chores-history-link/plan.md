---
task: chores-history-link
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: History link on the All chores page

## Summary

In `overview` mode, `ChoreRow` renders a second `RouterLink` in its detail line, next to the room link: icon + "History"/"Istoric", opening `/history?choreId=<id>`. The Room page row (non-overview) is untouched. Web only; no API, i18n or dependency change.

## Context

- `web/src/components/ChoreRow.vue`: the room link (`RouterLink`, `.room-link`, 44 px, imported because `ChoreRow.spec.js` mounts without a router) is the pattern to copy; `UI_ICONS.history` and `nav.history` already exist (used by the ⋮ menu).
- `web/src/router/index.js`: route `history` at `/history`; the `choreId` query filter exists (history-filters-ui).
- `vue.md` VUE-6: touch targets at least 44 px high.
- `ChoresView.spec.js` mounts with a real router (`routes`), so it can check `href` and navigation; `ChoreRow.spec.js` has no router, so it only covers the non-overview case.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/components/ChoreRow.vue` | modify | History `RouterLink` in overview mode; rename the shared link style |
| 2 | `web/src/views/__tests__/ChoresView.spec.js` | modify | R1–R3 on the rendered page |
| 3 | `web/src/components/__tests__/ChoreRow.spec.js` | modify | R4: no link outside overview |

## Steps

### Step 1. Add the link in `ChoreRow.vue`

Place it after the room link, inside the same detail-line `div`, with the same guard on overview. It does not need `chore.room?.id`, only `overview`. The Room page row keeps its menu item.

```vue
<RouterLink
  v-if="overview"
  :to="{ name: 'history', query: { choreId: chore.id } }"
  class="detail-link"
  data-testid="chore-history-link"
>
  <v-icon :icon="UI_ICONS.history" size="16" class="mr-1" />{{ t("nav.history") }}
</RouterLink>
```

Style: rename `.room-link` to `.detail-link` (both links share it, so one rule gives the 44 px height); keep the default link colour so it reads as a link, underline off like the room link. Update the existing comment to say both links are 44 px targets (VUE-6).

```css
.detail-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-decoration: none;
}
```

### Step 2. Tests

- `ChoresView.spec.js`: extend the existing "lists every chore once…" test or add one new test (T1) using the same `mockApi()` data; check each `li` has `chore-history-link`, text "History", `href` equal to `/history?choreId=<id>` for the first row. Add T2 in the same test or the next: click the link and assert `router.currentRoute.value` has `name: "history"` and `query.choreId`.
- `ChoreRow.spec.js`: T3 mounts a default (non-overview) row and asserts no `chore-history-link`; the existing hold-menu test already proves the menu History item.
- RO label: check the existing message `nav.history` in `ro` through `createAppI18n("ro")` in T1's twin (one `expect` on the RO text, "Istoric").
- The 44 px height comes from a scoped CSS class that jsdom does not compute; it is verified by review of the class and visually in task-testing, not by a unit test.

## Interfaces and data

UI only: a new link on each All chores row, target `{ name: "history", query: { choreId } }`. No endpoint, data or configuration change; no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `ChoresView.spec.js` | every row has `chore-history-link`, text "History", `href` `/history?choreId=<id>` | R1, R2, R3 | new |
| T2 | `ChoresView.spec.js` | following the link sets route `history` with `query.choreId` | R2 | new |
| T3 | `ChoresView.spec.js` | in RO the link text is "Istoric" | R3 | new |
| T4 | `ChoreRow.spec.js` | non-overview row has no `chore-history-link` | R4 | new |
| T5 | `ChoreRow.spec.js` | hold menu still has the History item | R4 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. Manual check in task-testing: the link is at least 44 px high at 360 px width and opens History filtered to the chore.

## Placeholders and tech debt

None.

## Size

- Production code: about 15 changed lines in 1 file; new runtime dependencies: none
- Increment budget: fits

## Risks

- Narrow rows wrap with a third detail item: the detail line is already `flex-wrap`, so it wraps instead of overflowing; check at 360 px in task-testing.
- `RouterLink` without a router in `ChoreRow.spec.js`: the link renders only in overview mode, which that spec does not use.
