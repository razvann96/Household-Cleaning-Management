---
task: completions-api
artifact: tech-debt
---

# Tech debt: completions-api

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-completions-api-1 | `api/src/recurrence.js` (`SEARCH_DAYS`) | A fixed rule whose next day is more than 732 days after the completion day gets `nextDueAt: null` and is never due again; only `FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29` (after a leap day) and rules with a large INTERVAL reach it. Accepted by R11 | limitation | a search bounded by periods instead of days, if such rules matter | open |
