# Tech debt

Open shortcuts and placeholders. Each item comes from the `tech-debt.md` of a task or from a finding its code review accepted as debt; placeholders carry the same ID in a `TODO(<id>)` comment.

| ID | Location | Description | Removed by | Status |
| --- | --- | --- | --- | --- |
| TD-api-foundation-F1 | `api/src/middleware/errors.js:22` | A 4xx error without a message (for example a thrown `{ status: 400 }`) answers `{}`, outside the error format (API-4). Not reachable today: no code throws such a value, and body-parser errors always have a message. Fix: fall back to a fixed message when `error.message` is missing or empty. | the first task that throws its own 4xx errors (`read-api`) | open |
