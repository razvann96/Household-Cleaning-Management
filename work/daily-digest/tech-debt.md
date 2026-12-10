---
task: daily-digest
artifact: tech-debt
---

# Tech debt: daily-digest

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-daily-digest-1 | `api/src/digest/digest.js` (`isDigestDue`) | No quiet hours: the digest is sent at the digest time whatever the member's quiet hours (version 1 R5, R7) | placeholder | `digest-quiet-hours` | open |
| TD-daily-digest-2 | `api/src/db/users.js` (`listPushTargets`) | Each minute's run reads every subscription, its user and household: 4 members with 2 devices ≈ 16 reads a minute, ≈ 23 000 a day, close to half the free Firestore quota | shortcut | `deploy` (sizes it, or groups targets per household / indexes the due time) | open |
| TD-daily-digest-3 | `api/src/db/users.js` (subscriptions are only read and deleted) | Nothing stores a push subscription yet, so the digest sends nothing outside tests | limitation | `push-subscriptions-api`, then `daily-digest-ui` | open |
