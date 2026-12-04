---
task: web-layout-shell
artifact: tech-debt
---

# Tech debt: web-layout-shell

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-web-layout-shell-1 | `web/src/views/PlaceholderView.vue` | One placeholder view serves Today, Rooms and History with a "coming soon" state | placeholder | `today-ui`, `rooms-chores-views`, `history-infinite-scroll` (each replaces its route's component) | open |
| TD-web-layout-shell-2 | `web/src/views/SettingsView.vue` | Settings holds only the system status block | placeholder | `member-settings-ui` | open |
