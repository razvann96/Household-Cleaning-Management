---
task: web-i18n
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: web-i18n
roadmap_item: web-i18n
---

# Scope: Language switcher, saved choice and translation files per feature

## Goal

A visitor can switch the web app between Romanian and English at any time, and the app remembers the choice on the next visit; the translations are split into one folder per feature.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A switcher with the buttons RO and EN sits in a header in `App.vue`, above every page | Given the home page in Romanian, when the user clicks EN, then all its text shows in English without a reload and EN is marked active (`aria-pressed="true"`) |
| R2 | The chosen language is saved in `localStorage` and restored at startup | Given the user chose EN, when the page reloads, then it shows in English |
| R3 | Without a saved choice, or with an unsupported saved value, the app starts in Romanian | Given no saved value or the value `fr`, when the app starts, then it shows in Romanian |
| R4 | A blocked `localStorage` does not break the switcher | Given `localStorage` throws on read and write, when the app starts and the user clicks EN, then it starts in Romanian, switches to English for this visit and raises no error |
| R5 | `<html lang>` always matches the current language | Given a start with EN saved, or a click on RO, then `document.documentElement.lang` is `en`, respectively `ro` |
| R6 | Messages live in `web/src/i18n/locales/<feature>/{ro,en}.json` (today `common` and `home`), merged into one message tree; each file's top-level key is its feature | Given the moved files, when the app runs, then the home page shows the same texts as before and the parity test checks that every folder has the same keys in `ro` and `en` |
| R7 | The header and switcher are responsive and accessible (VUE-6) | Given widths of 360, 768 and 1440 px, in a desktop browser and on a phone, then the header stays on one line without horizontal scroll or overlap, the buttons are at least 44 px high, and they sit in a group with a translated `aria-label` |

## Out of scope

- Saving the language in the member profile (`users/{uid}.locale`): `member-settings-ui`.
- Moving the switcher into the sidebar or bottom navigation: `web-layout-shell`.
- Detecting the browser language; date and number formats; lazy loading of messages; a translated `<title>`.
- Styling beyond what R7 needs (the UI library is chosen in `web-layout-shell`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| vue-i18n 11.4.25 (already installed, VUE-5) | the standard's library; no new dependency | none for this scope | chosen |
| fluent-vue 3.8.3 | Fluent syntax, good plural rules | replaces a working setup; outside the standard | rejected |
| Vite `import.meta.glob` (eager) to merge the feature files | built into Vite; no dependency; the starter uses it | a small merge function to test | chosen |
| `@intlify/unplugin-vue-i18n` 11.2.9 (`include` glob, precompiled messages) | precompiles messages | a new dev dependency and build configuration for two small files | rejected |
| Lazy loading one language at a time | smaller first bundle | async switch, more code; the messages are a few kB | rejected |
| `localStorage` for the choice | synchronous, works before sign-in | per device only | chosen |
| Member profile (`users/{uid}.locale`) | follows the user across devices | needs `auth-api` and `member-settings-ui` | later (`member-settings-ui`) |
| Button group RO/EN | one tap, visible state | takes more room than a select with many languages | chosen |
| `<select>` | scales to many languages | two taps for two languages | rejected |
| Browser language for the first visit | friendly for English browsers | one more branch; the brief is Romanian-first | rejected (user) |

Sources:

- https://vue-i18n.intlify.dev/guide/essentials/started.html
- https://vue-i18n.intlify.dev/guide/advanced/composition.html
- https://vue-i18n.intlify.dev/guide/advanced/lazy.html
- https://github.com/intlify/bundle-tools/tree/main/packages/unplugin-vue-i18n
- https://fluent-vue.demivan.me/
- https://vite.dev/guide/features.html#glob-import
- https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
- https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/lang
- Starter reference: `git show starter:ui/src/app/i18n.js`, `starter:ui/src/shared/components/LanguageSwitcher.vue`

## Constraints and assumptions

- vue-i18n in Composition API mode, `ro` default and fallback (D13); `createAppI18n` stays a factory so each test mounts its own instance (TEST-4).
- Supported languages: `ro`, `en`. The storage key is chosen in planning.
- Every new text, such as the group's `aria-label`, exists in both languages (VUE-5); components use `<script setup>` (VUE-1).
- No new dependency.
- R7 is checked by hand in task-testing: in the browser's responsive mode at 360, 768 and 1440 px, and on a real phone if one is on the same network (`vite --host`); jsdom unit tests cannot measure layout.

## Impact

- Code areas touched: `web/src/i18n/` (index, locales, parity test), `web/src/App.vue`, a new `web/src/components/LanguageSwitcher.vue`, possibly `web/src/main.js`.
- Blast radius: low; only the web app's startup and text lookup; the API is untouched.
- Increment budget: fits (about 100 lines of production code in 6–8 files, no new dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None new; the profile sync is already part of `member-settings-ui`.

## Open questions

- None
