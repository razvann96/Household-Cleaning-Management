---
task: freshness-elsewhere
artifact: tech-debt
---

# Tech debt: freshness-elsewhere

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-freshness-elsewhere-1 | `web/src/views/TodayView.vue`, `web/src/views/RoomView.vue` | Still past VUE-1's "about 200 lines": `TodayView.vue` 215 → 222, `RoomView.vue` 203 → 206 (an import and a tag each, as planned). `docs/TECH_DEBT.md` marks TD-realtime-today-F2 resolved at 190 lines, which is out of date, and no open row covers either view's size. No `TODO` marker: a file-size limitation, as the earlier VUE-1 rows | limitation | a later split of a view's loaded branch into components | open |
