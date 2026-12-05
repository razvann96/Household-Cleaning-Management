# Known issues

Bugs and limitations that are known but not fixed. Each item names the task in which it was found.

| ID | Description | Severity | Found in | Status |
| --- | --- | --- | --- | --- |
| KI-api-foundation-1 | A JSON body that is valid but not an object or array (`"hello"`, `123`) answers 400 `Request body is not valid JSON`, which misnames the cause (`express.json` strict mode); the error format is respected | low | api-foundation | open |
| KI-web-foundation-1 | An unknown path such as `/nope` shows only the header with the language switcher; the router has no catch-all (not-found) route yet (web-layout-shell) | low | web-foundation | closed by web-layout-shell (R6: a translated not-found page inside the shell) |
| KI-web-foundation-2 | `npm audit` in `web/` reports 5 moderate advisories (`minimatch`, `glob`) in development dependencies only, through `@vue/test-utils` → `js-beautify` → `editorconfig`/`glob`; the fix is a forced breaking upgrade; runtime dependencies have none | low | web-foundation | open |
| KI-web-i18n-1 | In development only, with `localStorage` blocked, the dev server shows a blank page: `@vue/devtools-kit` (loaded by `vite-plugin-vue-devtools` and, through pinia and vue-router, by `@vue/devtools-api`) reads storage unguarded before the app mounts. The production build works. Predates web-i18n; reproduced only with a patched `Storage.prototype` | low | web-i18n | open |
| KI-firestore-connection-1 | After the Firestore emulator (or database) comes back, the first `/api/health/ready` call can still answer 503 (timeout) while the client reconnects; the next call answers 200 | low | firestore-connection | open |
| KI-firestore-connection-2 | A terminal or agent process started before the JDK install does not see `java`, so `npm --prefix api test` and `run emulators` fail until it is restarted | low | firestore-connection | open |
| KI-firestore-connection-3 | `npm audit` in `api/` reports 14 advisories (13 moderate, 1 high), all through the development dependency `firebase-tools`; `npm audit fix --force` would downgrade it to 13.x; runtime dependencies have none (`npm audit --omit=dev`: 0) | low | firestore-connection | open |
| KI-chore-catalog-api-1 | `GET /api/catalog/templates` returns the summaries in document-ID order (apartment, house, studio), not by size; `onboarding-ui` can sort on the client | low | chore-catalog-api | open |
| KI-read-api-1 | The read routes are open: any caller reads any household until `auth-api` (TD-read-api-1) | medium | read-api | closed by auth-api (R4: `authenticate` and `requireMember` on every household route) |
| KI-read-api-2 | `choreCount` is read as stored and stays 0 until `rooms-write-api` and `chores-write-api` maintain it | low | read-api | open |
| KI-web-layout-shell-1 | In development, the first page load after a cold Vite cache logs `504 (Outdated Optimize Dep)` for `vuetify_components_VList.js` and `VNavigationDrawer.js`: Vite finds the Vuetify components late and re-optimizes; the next load is clean. The build and the tests are not affected | low | web-layout-shell | open |
| KI-rooms-chores-views-1 | The Rooms navigation item is not highlighted (no `aria-current`, not bold) on `/rooms/:roomId`; it is only on `/rooms` | low | rooms-chores-views | open |
| KI-seed-data-1 | `npm --prefix api run seed` hangs with no output when `FIRESTORE_EMULATOR_HOST` is set but the emulators are not running (the Admin SDK keeps retrying); stop it with Ctrl+C and start the emulators first | low | seed-data | open |
| KI-seed-data-2 | Faker's `fakerRO.person.fullName()` sometimes adds a title that does not fit the first name, for example `Dra Darius Lazar` or `Dna Janeta Iacob` in `demo-apartment` | low (cosmetic) | seed-data | open |
| KI-auth-api-1 | The web Rooms and Room pages show their error state: the API answers 401 because the web app sends no ID token until `auth-web-google` | low | auth-api | open |
| KI-auth-api-2 | `npm --prefix api run seed` logs "1 members" for `demo-studio` (the count is not pluralized) | low (cosmetic) | auth-api | open |
