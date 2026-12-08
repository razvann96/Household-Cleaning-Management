---
task: history-infinite-scroll
artifact: tech-debt
---

# Tech debt: history-infinite-scroll

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-history-infinite-scroll-1 | `web/src/views/HistoryView.vue` | No room or person filter on the page, no chore link in the chore menu, no chore chip (R10, R11); the API already accepts `roomId`, `choreId` and `uid` | placeholder | `history-filters-ui` | open |
| TD-web-layout-shell-1 | `web/src/views/PlaceholderView.vue` | The History placeholder | placeholder | this task (file deleted) | resolved |
| TD-completions-api-F1 | `api/src/routes/households.js` | No GET for the POST's `Location` | limitation | this task (`GET .../completions/:completionId`) | resolved |
