---
task: rooms-chores-views
artifact: tech-debt
---

# Tech debt: rooms-chores-views

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-rooms-chores-views-1 | `web/src/config.js` | the household ID comes from `VITE_DEMO_HOUSEHOLD_ID`, not from the signed-in user | placeholder | `auth-web-google` and `onboarding-ui` | open |
| (no code ID) | `web/src/views/RoomView.vue` | appliance entries are read as a string or `{ type, name }`, because the stored shape is not fixed | shortcut | `rooms-write-api` | open |
| (no code ID) | `web/src/components/ChoreRow.vue` | recurrence text only for `elastic`; other types show nothing | limitation | `chores-crud-ui` | open |
