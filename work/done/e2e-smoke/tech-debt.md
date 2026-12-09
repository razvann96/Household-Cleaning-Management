---
task: e2e-smoke
artifact: tech-debt
---

# Tech debt: e2e-smoke

| ID | Location | Description | Kind | Removed by | Status |
| --- | --- | --- | --- | --- | --- |
| TD-e2e-smoke-1 | `web/e2e/smoke.spec.js` | The popup sign-in needs the Internet: the Firebase SDK and the Auth emulator's helper iframe load `apis.google.com/js/api.js`, and the emulator popup loads unpkg (material-components-web) and Google Fonts. Against TEST-5, but unavoidable while R2 requires the real popup | limitation | a test-only sign-in (rejected in `scope.md`) or an offline emulator widget in `firebase-tools` | open |
