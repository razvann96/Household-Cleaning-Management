---
task: web-i18n
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: web-i18n

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: step 1 "Translation files per feature" + step 2 (message loading only)

- Commit: `7cd4211` refactor(i18n): split the translations into one folder per feature
- Changes:
  - `web/src/i18n/locales/home/{ro,en}.json`: moved with `git mv` from `i18n/`; `app` block removed, `home` texts unchanged
  - `web/src/i18n/locales/common/{ro,en}.json`: new, `common.appName` and `common.language`
  - `web/src/i18n/index.js`: `SUPPORTED_LOCALES`, eager `import.meta.glob`, private `buildMessages`; factory uses it
  - `web/src/views/HomeView.vue`: `app.name` → `common.appName`
  - `web/src/views/__tests__/HomeView.spec.js`: import paths only
  - `web/src/i18n/__tests__/locales.spec.js`: rewritten (T5)
- Decisions: `buildMessages` guard written with braces (critique S1, `curly`). T5 also asserts at least one feature folder is found, so an empty glob cannot pass vacuously.
- Tests: T5, per feature folder: `ro.json` and `en.json` exist, the only top-level key equals the folder name, flattened keys are equal. HomeView tests unchanged except imports.
- Review focus: the path regex in `buildMessages` (`/\/(\w+)\.json$/`) and the shallow merge, which relies on the one-key-per-file rule that T5 enforces.
- Deviation from the plan: step 1 alone cannot pass the tests (GIT-3), because `index.js` and both specs imported `i18n/ro.json`/`en.json`. So the glob, `SUPPORTED_LOCALES` and `buildMessages` from step 2 moved into this commit; step 5's tests are spread over the increments that need them. Impact: none on the result; the final code matches the plan.

## Increment 2: step 2 "`i18n/index.js`" (saved choice, `setLocale`, `<html lang>`)

- Commit: `75362b2` feat(i18n): remember the chosen language and set it on html lang
- Changes:
  - `web/src/i18n/index.js`: `STORAGE_KEY`, private `readSavedLocale`, exported `setLocale(localeRef, locale)`; `createAppI18n(locale = readSavedLocale())` sets `document.documentElement.lang`
  - `web/src/i18n/__tests__/index.spec.js`: new (T2–T4)
- Decisions: critique S4: `DEFAULT_LOCALE` stays exported (it was already) and is now used by T3, so every export has an importer (JS-6). The factory comment got a second line saying what the default argument does.
- Tests:
  - T2: `setLocale(…, "en")`, then a new `createAppI18n()` starts in `en` and `<html lang>` is `en`
  - T3: no saved value, then `"fr"` saved: both start in `DEFAULT_LOCALE` (`ro`)
  - T4: `Storage.prototype.getItem`/`setItem` throw `SecurityError`: factory starts in `ro`, `setLocale` does not throw and switches to `en`; it also asserts both spies were called, so the blocked path is really exercised
- Review focus: the two `try`/`catch` blocks around storage (R4); `setLocale` sets the locale and `<html lang>` before touching storage, so a blocked storage never stops the switch.
- Deviation from the plan: none.

## Increment 3: step 3 "`LanguageSwitcher.vue`"

- Commit: `b56290e` feat(i18n): add the RO/EN language switcher component
- Changes: `web/src/components/LanguageSwitcher.vue`: new; `role="group"` with `aria-label` from `common.language`, one button per locale with `lang`, `aria-pressed`, text `RO`/`EN`; scoped CSS, buttons ≥ 44×44 px, active button bold on a filled background
- Decisions: active button: white text on a `#1f2937` background; inactive buttons inherit the text colour with a `currentColor` border, since the app has no theme yet (`web-layout-shell`).
- Tests: covered by T1 in increment 4 (the component is first rendered there).
- Review focus: `choose` passes the ref (`locale`), not its value; written in the script on purpose.
- Deviation from the plan: none.

## Increment 4: step 4 "`App.vue`" + T1

- Commit: `cba3a3a` feat(i18n): show the language switcher in a header on every page
- Changes:
  - `web/src/App.vue`: `<header class="app-header">` with `LanguageSwitcher` above `<RouterView />`; scoped flex CSS, no fixed widths
  - `web/src/__tests__/App.spec.js`: new (T1)
- Decisions: T1 follows critique S2 and S3: it starts in `ro` with the API mocked as unreachable, asserts the status text (not the `<h1>`, identical in both languages), clicks EN, then clicks RO again. Buttons are found by their `lang` attribute, not by text.
- Tests: T1: Romanian status → click EN → English status, group `aria-label` = `en.common.language`, EN `aria-pressed="true"`, RO `"false"`, `<html lang>` `en` → click RO → Romanian status, RO pressed, `<html lang>` `ro`.
- Review focus: `afterEach` resets the storage and `<html lang>`, since `setLocale` writes both (TEST-4).
- Deviation from the plan: none.

## Increment 5: step 2, T2 strengthened

- Commit: `2894784` test(i18n): check that a reload sets html lang from the saved language
- Changes: `web/src/i18n/__tests__/index.spec.js`: T2 clears `<html lang>` between `setLocale` and the second `createAppI18n()`
- Decisions: found while checking the work: `setLocale` had already set `<html lang>` to `en`, so T2's assertion could not catch a factory that skips it. With the reset, T2 covers R5 at startup, as the plan assigns.
- Tests: T2 (changed).
- Review focus: none beyond the one line.
- Deviation from the plan: none.

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 7 passed, 0 failed; web 12 passed, 0 failed |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | succeeds; the bundle contains the `common` messages (glob bundled) |

Production code: 8 files, 124 lines added and 11 removed (`git diff --stat 4694866..HEAD`, tests excluded); no new dependency.

## Notes for testing

- Start: `npm --prefix api run dev` and `npm --prefix web run dev -- --host`; the switcher is at the top right of every page.
- Saved choice: DevTools → Application → Local Storage, key `household-cleaning.locale`; set it to another value (`fr`) and reload to check the Romanian default.
- Blocked storage: Firefox with `dom.storage.enabled = false`, or a browser's "block all cookies" setting; the switch still works for the visit.
- R7 by hand: the checks listed in the plan (360/768/1440 px, phone, 44 px buttons, screen reader label).
