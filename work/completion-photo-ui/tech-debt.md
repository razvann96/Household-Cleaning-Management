---
task: completion-photo-ui
artifact: tech-debt
---

# Tech debt: completion-photo-ui

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-completion-photo-ui-1 | `web/src/components/HistoryPhoto.vue` | No ⋮ menu in History: a row cannot add, replace or remove a photo (R7, R8, R9 deferred by the user); a row without a photo has no photo control at all. Today's Undo of the whole completion still removes its photo | placeholder | `history-photo-actions` | open |
