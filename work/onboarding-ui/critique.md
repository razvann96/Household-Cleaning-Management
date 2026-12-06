---
task: onboarding-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved
---

# Plan critique: onboarding-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | Unchanged from round 1: R1–R10 map to steps 2–8 and T1–T14; R11 goes to task-doc-updates, `.env.example` is in step 8. The new keyboard manual check covers R5/R6 on the cards. |
| One logical increment; existing behavior keeps working | pass | v2 changes only step 2 (a comment), step 5 (`:loading`), step 6 (card markup, constant) and one manual check. The test changes from round 1 still apply. |
| Within the increment budget (files, lines, dependencies) | pass | Same 9 code files; the card attributes add a few template lines, still within the ~160-line view and ~290 lines in total. The fallback (`TemplateCards.vue`) remains. No new dependency. |
| Testable: essential tests mapped to requirements, commands given | pass | T9–T13 unchanged; keyboard use is a manual check, which is proportionate. |
| Concise: under about 200 lines, snippets only for critical parts | pass | 222 lines with frontmatter, about 10 of them the "Changes since" table; snippets still only for load, guard, retry and submit. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, 2, 4, 5, 6, 7; TEST-5, 7. |
| Consistent with `docs/ARCHITECTURE.md` | pass | Unchanged: D51 kept, D34 and the `config.js` row retired by task-doc-updates. |
| No over-engineering | pass | The card stays a plain `v-card`; no item group or new component. |
| Placeholders recorded, with what removes them | pass | None in code; follow-ups named; TD-rooms-chores-views-1 resolved. |
| Snippets correct and secure | pass | Installed Vuetify 4.3.6 `VCard.js:146` sets `tabindex` only when disabled, so the explicit `tabindex="0"` is needed and, as a fallthrough attribute, wins over the root's `undefined`. `@click` makes the card clickable (`composables/router.js:15`, `hasEvent(attrs, 'click')`), adding the link style and ripple; `onClick` from `link.navigate` is undefined without `to`, so only `choose(id)` runs. `MAX_NAME_LENGTH` sits at the top level of `<script setup>`, as the comment says. |
| Risks identified | pass | Unchanged and sufficient. |

## Required changes

None. All four round-1 suggestions are taken as listed in "Changes since the previous version".

## Suggestions

- Step 6: the `MAX_NAME_LENGTH` snippet places the constant inside the `submit()` block although its comment says top level; write it at the top level in the code, as stated.
- Step 6: Space on a `role="button"` element normally fires on keyup; `@keydown.space.prevent` is fine here (it also stops the page scroll), no change needed beyond the planned manual check.

## Decision

Approved: development can start.
