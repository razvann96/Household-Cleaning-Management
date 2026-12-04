# Known issues

Bugs and limitations that are known but not fixed. Each item names the task in which it was found.

| ID | Description | Severity | Found in | Status |
| --- | --- | --- | --- | --- |
| KI-api-foundation-1 | A JSON body that is valid but not an object or array (`"hello"`, `123`) answers 400 `Request body is not valid JSON`, which misnames the cause (`express.json` strict mode); the error format is respected | low | api-foundation | open |
| KI-web-foundation-1 | An unknown path such as `/nope` shows only the header with the language switcher; the router has no catch-all (not-found) route yet (web-layout-shell) | low | web-foundation | open |
| KI-web-foundation-2 | `npm audit` in `web/` reports 5 moderate advisories (`minimatch`, `glob`) in development dependencies only, through `@vue/test-utils` → `js-beautify` → `editorconfig`/`glob`; the fix is a forced breaking upgrade; runtime dependencies have none | low | web-foundation | open |
| KI-web-i18n-1 | In development only, with `localStorage` blocked, the dev server shows a blank page: `@vue/devtools-kit` (loaded by `vite-plugin-vue-devtools` and, through pinia and vue-router, by `@vue/devtools-api`) reads storage unguarded before the app mounts. The production build works. Predates web-i18n; reproduced only with a patched `Storage.prototype` | low | web-i18n | open |
