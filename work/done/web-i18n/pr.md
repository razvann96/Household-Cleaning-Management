---
task: web-i18n
artifact: pr
branch: web-i18n
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/3
---

# feat(i18n): add a RO/EN language switcher and split the translations per feature

## Summary

A visitor can switch the web app between Romanian and English at any time from a header above every page, and the app remembers the choice in `localStorage` on the next visit (Romanian when nothing valid is saved, and the switch still works when storage is blocked). `<html lang>` always follows the current language, and the translations now live in one folder per feature.

## Changes

- Translations split into `web/src/i18n/locales/<feature>/{ro,en}.json` (`common`, `home`; `home` moved with `git mv`), merged per language by a pure `buildMessages` over an eager `import.meta.glob`; `app.name` became `common.appName`, and `common.language` is new (`web/src/views/HomeView.vue` uses the new key).
- `web/src/i18n/index.js`: `SUPPORTED_LOCALES`; `createAppI18n()` without an argument reads the saved choice (allow-listed, `ro` otherwise) and sets `<html lang>`; `setLocale(localeRef, locale)` is the one function that changes the locale, `<html lang>` and the saved value (`household-cleaning.locale`); both storage calls are guarded by `try`/`catch`.
- New `web/src/components/LanguageSwitcher.vue`: a `role="group"` with a translated `aria-label`, RO and EN buttons with `aria-pressed` and `lang`, at least 44×44 px, the active state shown by weight and fill, not by colour alone.
- `web/src/App.vue`: a header with the switcher above `<RouterView />`, flex layout without fixed widths.
- Tests: new `web/src/__tests__/App.spec.js` (switch EN and back to RO) and `web/src/i18n/__tests__/index.spec.js` (saved choice, unsupported value, blocked storage, `<html lang>` after a reload); `locales.spec.js` rewritten to check key parity and the top-level key per feature folder; `HomeView.spec.js` import paths only.
- Size: 8 production files, +124 / -11 lines; no new dependency; `main.js` and the API untouched.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
```

Manual checks (run `npm --prefix api run dev` and `npm --prefix web run dev -- --host`):

1. Open `http://localhost:5173/` with empty storage: the texts are in Romanian and RO is pressed. Click EN: the texts switch to English without a reload, EN is pressed and `<html lang="en">`.
2. Reload: the page stays in English. Click RO: it is back in Romanian, with `lang="ro"`.
3. In DevTools → Application → Local Storage, set `household-cleaning.locale` to `fr` and reload: the page starts in Romanian.
4. Responsive mode at 360, 768 and 1440 px, and on a phone on the same network: the header stays on one line, there is no horizontal scroll and the buttons are 44 px high.
5. Keyboard: Tab reaches RO, then EN, and Enter switches the language; a screen reader announces the group "Limbă" / "Language".

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- Known issue (low, predates this task): with `localStorage` blocked, the dev server shows a blank page because `@vue/devtools-kit` reads storage unguarded; the production build works. To be recorded in `docs/KNOWN_ISSUES.md`.
- `member-settings-ui`: save the language in the member profile (already planned).
- `web-layout-shell`: move the switcher into the app's navigation (already planned).
