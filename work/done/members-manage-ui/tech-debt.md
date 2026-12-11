---
task: members-manage-ui
artifact: tech-debt
---

# Tech debt: members-manage-ui

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-members-manage-ui-1 | `web/src/householdExit.js` | No detection of removal (scope R8): a removed member with the app open sees the "forbidden" reason on each request until the next page load re-reads the profile. Their own Leave then answers 404 and shows an error, leaving them on the household they no longer belong to. | placeholder | `removed-member-redirect` (reuses `exitHousehold`; handles both the 403 and the 404 on Leave) | open |
