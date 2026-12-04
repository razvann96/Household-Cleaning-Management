---
task: web-i18n
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Language switcher, saved choice and translation files per feature

## Summary

Move the messages into `web/src/i18n/locales/<feature>/{ro,en}.json` (`common`, `home`), merged per language by a pure `buildMessages` over an eager `import.meta.glob`. `createAppI18n` stays a factory; called without a locale it reads the saved choice (validated, `ro` otherwise) and sets `<html lang>`. A new `LanguageSwitcher.vue` (RO/EN button group) sits in a header in `App.vue` and calls `setLocale`, the one function that changes the language, `<html lang>` and the saved value together. Five new or rewritten tests cover R1–R6; R7 is checked by hand.

## Context

- `web/src/i18n/index.js`: `createAppI18n(locale = "ro")`, Composition API mode, `ro` fallback; messages from `ro.json`/`en.json` with top-level keys `app` and `home`.
- `web/src/main.js`: `.use(createAppI18n())`; stays unchanged, because the factory's default argument becomes the saved choice.
- `web/src/App.vue`: only `<RouterView />`. No global CSS exists (`src/assets/` was removed in `web-foundation`).
- `web/src/views/HomeView.vue`: uses `app.name` and `home.*`.
- Tests: `i18n/__tests__/locales.spec.js` (parity over the two files), `views/__tests__/HomeView.spec.js` (imports `@/i18n/en.json`, `@/i18n/ro.json`).
- `web/eslint.config.js`: `globals.browser`, so `localStorage` and `document` are known globals.
- Starter `ui/src/app/i18n.js` and `LanguageSwitcher.vue`: reference. Ported: the glob, the guarded storage read/write, the button group with `aria-pressed`. Not ported: the singleton `i18n`, `deepMerge` (one top-level key per file makes a shallow merge enough), Tailwind classes.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/i18n/index.js` | modify | `SUPPORTED_LOCALES`, `setLocale`, private `buildMessages` and `readSavedLocale`; factory reads the saved choice and sets `<html lang>` (R2–R6) |
| 2 | `web/src/i18n/locales/common/ro.json`, `en.json` | create | `common.appName` (was `app.name`) and `common.language` (group label) (R6, R7) |
| 3 | `web/src/i18n/locales/home/ro.json`, `en.json` | move (`git mv` from `i18n/ro.json`, `i18n/en.json`) and edit | keep only `home` (R6) |
| 4 | `web/src/components/LanguageSwitcher.vue` | create | RO/EN button group (R1, R7) |
| 5 | `web/src/App.vue` | modify | header with the switcher above `<RouterView />`; scoped layout CSS (R1, R7) |
| 6 | `web/src/views/HomeView.vue` | modify | `t("app.name")` → `t("common.appName")` (R6) |
| 7 | `web/src/i18n/__tests__/locales.spec.js` | modify (rewrite) | parity per feature folder (T5) |
| 8 | `web/src/i18n/__tests__/index.spec.js` | create | T2–T4 |
| 9 | `web/src/__tests__/App.spec.js` | create | T1 |
| 10 | `web/src/views/__tests__/HomeView.spec.js` | modify | import paths only |

Production files: rows 1–6, 8 files. `main.js` is not touched.

## Steps

### Step 1. Translation files per feature

1. `git mv web/src/i18n/ro.json web/src/i18n/locales/home/ro.json`, the same for `en.json`; remove the `app` block from both, so each holds only `{ "home": { … } }` with unchanged texts.
2. Create `locales/common/ro.json` and `en.json`:
   - ro: `{ "common": { "appName": "Household Cleaning", "language": "Limbă" } }`
   - en: `{ "common": { "appName": "Household Cleaning", "language": "Language" } }`
3. `HomeView.vue`: `t("app.name")` → `t("common.appName")`. No other change.

### Step 2. `i18n/index.js`

Keep `DEFAULT_LOCALE`; add the code below. Only `SUPPORTED_LOCALES` and `setLocale` are exported (JS-6). `buildMessages` is pure (JS-8); the storage and `document` side effects stay in `readSavedLocale`, `setLocale` and the factory.

```javascript
export const SUPPORTED_LOCALES = ["ro", "en"];
const STORAGE_KEY = "household-cleaning.locale";

// Each feature's locales/<feature>/<locale>.json; one top-level key per file, so a shallow merge is enough.
const localeFiles = import.meta.glob("./locales/*/*.json", {
  eager: true,
  import: "default",
});

function buildMessages(files) {
  const messages = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => [locale, {}]));
  for (const [path, content] of Object.entries(files)) {
    const locale = path.match(/\/(\w+)\.json$/)?.[1];
    if (messages[locale]) Object.assign(messages[locale], content);
  }
  return messages;
}
```

```javascript
function readSavedLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED_LOCALES.includes(saved) ? saved : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE; // storage blocked (private mode, privacy settings)
  }
}

// The only place that changes the language: the vue-i18n locale, <html lang> and the saved choice (R2, R5).
export function setLocale(localeRef, locale) {
  localeRef.value = locale;
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // storage blocked: the choice lasts for this visit only (R4)
  }
}
```

Factory: `createAppI18n(locale = readSavedLocale())` sets `document.documentElement.lang = locale` (R5 at startup), then returns `createI18n({ legacy: false, locale, fallbackLocale: DEFAULT_LOCALE, messages: buildMessages(localeFiles) })`. Tests that pass a locale explicitly never read storage. Keep the factory comment (TEST-4).

### Step 3. `LanguageSwitcher.vue` (VUE-1)

- `<script setup>`: `const { locale, t } = useI18n();` (global composer); import `SUPPORTED_LOCALES`, `setLocale` from `@/i18n`; `function choose(code) { setLocale(locale, code); }`. The handler lives in the script because the template unwraps refs: `setLocale(locale, code)` written in the template would pass the string, not the ref.
- Template: `<div role="group" :aria-label="t('common.language')" class="language-switcher">` with one `<button type="button">` per code: `:key="code"`, `:aria-pressed="locale === code"` (renders `"true"`/`"false"`), `:lang="code"`, `@click="choose(code)"`, text `{{ code.toUpperCase() }}` (language codes, not translatable text).
- Scoped CSS: group `display: inline-flex; gap: 0.25rem`; buttons `min-width: 44px; min-height: 44px` (VUE-6), a visible border, and `[aria-pressed="true"]` with bold text and a filled background, so the state does not rely on colour alone.

### Step 4. `App.vue`

```html
<header class="app-header"><LanguageSwitcher /></header>
<RouterView />
```

Scoped CSS: `.app-header { display: flex; justify-content: flex-end; align-items: center; padding: 0.5rem 1rem; }`. No fixed widths, so the header fits on one line from 360 px up (R7). The app name stays in `HomeView`'s `<h1>`; the header layout belongs to `web-layout-shell`.

### Step 5. Tests

Write T1–T5 (below), update `HomeView.spec.js` imports to `@/i18n/locales/home/{en,ro}.json`. Run `npm --prefix web run format`, then test and lint; then `npm --prefix web run build` once, to confirm the glob bundles the JSON.

## Interfaces and data

- UI: a header on every page with a button group (label `common.language`), buttons RO and EN; the active one has `aria-pressed="true"`.
- `@/i18n` exports: `DEFAULT_LOCALE`, `SUPPORTED_LOCALES`, `setLocale(localeRef, locale)` (takes the ref, not its value), `createAppI18n(locale = saved choice or "ro")`.
- Browser storage: `localStorage["household-cleaning.locale"]` = `"ro"` | `"en"`; any other value is ignored.
- Messages: `app.name` → `common.appName`; new `common.language`. No new dependency; no API change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `src/__tests__/App.spec.js` | `App` mounted with `createAppI18n("ro")`, a per-test `createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: HomeView }] })` (pushed to `/`, `await router.isReady()`), `get` mocked; click EN → `<h1>` and status show the English texts, EN `aria-pressed="true"`, RO `"false"`, group `aria-label` = `en.common.language`, `document.documentElement.lang === "en"` | R1, R5, R6, R7 (label) | new |
| T2 | `src/i18n/__tests__/index.spec.js` | `setLocale(createAppI18n().global.locale, "en")`, then a new `createAppI18n()` ("reload") has locale `en` and `<html lang>` `en` | R2, R5 | new |
| T3 | same | with no saved value, and with `"fr"` saved, `createAppI18n()` has locale `ro` | R3 | new |
| T4 | same | `vi.spyOn(Storage.prototype, "getItem" / "setItem")` throwing `DOMException`: `createAppI18n()` is `ro`; `expect(() => setLocale(i18n.global.locale, "en")).not.toThrow()` and the locale is `en` | R4 | new |
| T5 | `src/i18n/__tests__/locales.spec.js` | over `import.meta.glob("../locales/*/*.json", { eager: true, import: "default" })`: every folder has `ro.json` and `en.json` with the same flattened keys, and each file's only top-level key is its folder name | R6 | existing, rewritten (the file layout is the changed requirement, TEST-7) |
| — | `src/views/__tests__/HomeView.spec.js`, `src/api/__tests__/http.spec.js` | unchanged behaviour; HomeView only gets the new import paths | — | existing |

Isolation (TEST-4): `index.spec.js` and `App.spec.js` run `localStorage.clear()`, `document.documentElement.lang = ""` and `vi.restoreAllMocks()` in `afterEach` (`App.spec.js` also `vi.resetAllMocks()` for `get`).

Commands:

- test: `npm --prefix api test && npm --prefix web run test:unit -- --run` → all pass.
- lint: `npm --prefix api run lint && npm --prefix web run lint` → no output, exit 0.
- build: `npm --prefix web run build` → succeeds.
- R7 by hand (task-testing): `npm --prefix web run dev -- --host`; in the browser's responsive mode at 360, 768 and 1440 px, and on a phone on the same network: the header is one line, `document.documentElement.scrollWidth <= clientWidth`, each button ≥ 44 px high (DevTools box model), the group is announced with its label; reload after EN keeps English.

## Placeholders and tech debt

None.

## Size

- Production code: about 110 changed lines in 8 files (index.js ~40, switcher ~40, App.vue ~15, JSON ~15, HomeView 1); new runtime dependencies: none.
- Increment budget: fits.

## Risks

- `aria-pressed` bound to a boolean renders `"false"` only because Vue keeps `aria-*` boolean attributes as strings: T1 asserts both values.
- A second feature file with the same top-level key would overwrite the first in the shallow merge: T5 enforces one key per file, equal to the folder name.
- `createAppI18n` now touches `document`: harmless in jsdom; the tests reset `<html lang>`.

## Changes since the previous version

None (first version).
