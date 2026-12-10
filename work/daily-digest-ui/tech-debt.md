---
task: daily-digest-ui
artifact: tech-debt
---

# Tech debt: daily-digest-ui

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-daily-digest-ui-1 | `web/src/components/DigestSettings.vue` (`TODO` at the end of the template) | No quiet-hours fields; the digest time stays in the preferences form (scope R7, R8; split on 2026-12-10, the user's choice) | placeholder | `digest-quiet-hours-ui`: digest time and quiet hours in the Notifications section, `pickPreferences` keeps `quietHours`, the preferences form drops the digest time | open |
| TD-daily-digest-ui-2 | `web/public/push-sw.js` | A tap with only an uncontrolled window open (first visit, before a reload; no `clientsClaim`) focuses it but leaves it on its page, since `navigate` rejects there (plan Risks, C2) | limitation | turning on `clientsClaim`, if a later task accepts its effect on the update prompt | open |
