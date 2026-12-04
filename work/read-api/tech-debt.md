---
task: read-api
artifact: tech-debt
---

# Tech debt: read-api

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-read-api-1 | `api/src/routes/households.js` | the routes are open: no `authenticate`, no `requireMember`; any caller can read any household | placeholder | `auth-api` | open |
