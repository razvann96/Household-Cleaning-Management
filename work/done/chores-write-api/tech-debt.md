---
task: chores-write-api
artifact: tech-debt
---

# Tech debt: chores-write-api

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-chores-write-api-1 | `api/src/validation/chores.js` (`checkRecurrence`) | A `fixed` recurrence answers 400 "Fixed repeat rules are not supported yet": no RRULE allow-list, so R4's `fixed` type, R5 and the fixed branch of R6 are not delivered | placeholder | `chores-fixed-rules` | open |
