---
task: pwa-install
artifact: dev-log
plan_version: 2
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: pwa-install

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Dependencies"

- Commit: `31da87e` chore(web): add vite-plugin-pwa, the assets generator and workbox-window
- Changes: `web/package.json`: `workbox-window` ^7.4.1 in `dependencies`; `vite-plugin-pwa` ^2.0.0 and `@vite-pwa/assets-generator` ^2.0.0 in `devDependencies`; `web/package-lock.json`: the new packages
- Decisions: npm saved caret ranges, as every other entry in `package.json`; the lock pins 2.0.0, 2.0.0 and 7.4.1
- Tests: none new; the existing 241 web tests pass
- Review focus: a deep comparison of every existing lock entry finds only four changed, all Babel patch bumps (`@babel/parser`, `traverse`, `types` 7.29.17 → 7.29.18, `plugin-syntax-import-attributes` 7.29.7 → 7.29.17); `npm ls` shows them under `vite-plugin-pwa` → `workbox-build` → `@babel/core`; nothing was removed. `npm audit --omit=dev` reports only the existing `firebase` → `@grpc/grpc-js` advisories. `sharp` installed on Windows without problems
- Deviation from the plan: none

## Increment 2: plan step "2. Build configuration"

- Commit: `7520b05` feat(web): build a web app manifest, icons and an app-shell service worker
- Changes: `web/vite.config.js`: `VitePWA` after `vuetify()` (prompt registration, `pwaAssets` from `public/logo.svg`, the starter's manifest, `globPatterns`, `/api/` denylist), `apiProxy` shared by `server` and `preview`; `web/public/logo.svg`: ported from `starter:ui/public/logo.svg`; `web/public/favicon.ico`: deleted; `web/index.html`: hand-written favicon link removed
- Decisions: none
- Tests: none new (R1–R3 are build checks, see Commands); the existing web tests pass with the plugin loaded, so the plan's Vitest fallback was not needed
- Review focus: `navigateFallbackDenylist` and the absence of `runtimeCaching`: the `/api/` calls never go through the worker's caches or the `index.html` fallback. In this commit alone the plugin injects `registerSW.js` (no app code imports the register module yet); from increment 7 on (`App.vue` renders `UpdateSnackbar`) the app registers through `useRegisterSW` and the build no longer injects it
- Deviation from the plan: none

## Increment 3: plan step "3. Install store (VUE-2)"

- Commit: `e534162` feat(install): keep the browser's install prompt in a store
- Changes: `web/src/stores/install.js`: pure `installMode`, `useInstallStore` (`promptEvent`, `mode`, `visible`, `listen`, `install`), as the plan's snippet with braces; `web/src/stores/__tests__/install.spec.js`: new
- Decisions: none
- Tests: T4 (on an `EventTarget`, a cancelable `beforeinstallprompt` is kept and its default prevented, `mode` is `prompt`; `appinstalled` clears it)
- Review focus: the environment (`matchMedia`, `navigator.standalone`, user agent, touch points) is read once per store instance; `listen` is idempotent per instance, so each test's App adds its own listeners to `window` (harmless: each writes only to its own Pinia's store)
- Deviation from the plan: none

## Increment 4: plan step "7. Texts" (done before step 4)

- Commit: `678c2b8` feat(install): add the install and update texts in Romanian and English
- Changes: `web/src/i18n/locales/install/ro.json`, `en.json`: root key `install` with `title`, `cardTitle`, `intro`, `button`, `ios.{intro,share,add}`, `update.{message,reload}`
- Decisions: Romanian uses the typographic quotes „…” around the Add to Home Screen label, English “…”
- Tests: T8 (existing `locales.spec.js`): same keys in both languages under `install`
- Review focus: the Romanian texts (diacritics with comma below: ș, ț)
- Deviation from the plan: order only. The texts came before the card and the snackbar, so each of their commits renders real texts and its tests pass. No impact on the content

## Increment 5: plan step "4. InstallCard.vue"

- Commit: `5dd4796` feat(install): add an install card with the browser's dialog or the iOS steps
- Changes: `web/src/components/InstallCard.vue`: new, 33 lines; `web/src/components/__tests__/InstallCard.spec.js`: new
- Decisions: an `install.ios.intro` line above the steps list (the plan's Step 7 lists the key, Step 4 did not place it); `class="text-wrap"` on the title, so the long Romanian title wraps on a phone instead of being cut
- Tests: T1 (a fake event: the Install button with `en.json`'s text; one click calls `prompt` once and the button disappears), T2 (iPhone user agent through `Navigator.prototype`: the iOS steps with both texts, no Install button), T3 (`matchMedia` reporting standalone and an event present: no card)
- Review focus: T3's `matchMedia` stub also has no-op `addEventListener`/`removeEventListener`, in case Vuetify listens to the media query; it is deleted in `afterEach`, as the plan says (no `vi.stubGlobal`)
- Deviation from the plan: none

## Increment 6: plan steps "5. UpdateSnackbar.vue" and "8. Test setup"

- Commit: `3bcf5eb` feat(install): offer a reload when a new version of the app waits
- Changes: `web/src/components/UpdateSnackbar.vue`: new, 30 lines; `web/vitest.setup.js`: global mock of `virtual:pwa-register/vue`; `web/src/components/__tests__/UpdateSnackbar.spec.js`: new
- Decisions: the Reload button sits in the snackbar's `#actions` slot, as Vuetify places action buttons
- Tests: T5 (`needRefresh` true: the teleported snackbar shows `install.update.message`; Reload calls `updateServiceWorker` once with `true`)
- Review focus: the global mock returns fresh refs on every call, so no state leaks between specs; T5 overrides it with `mockReturnValueOnce`
- Deviation from the plan: step 8 was committed with step 5, whose test needs the mock. No impact

## Increment 7: plan step "6. Shell and pages"

- Commit: `d6fb097` feat(install): show the install card on Onboarding and Settings and the update offer in the shell
- Changes: `web/src/App.vue`: `useInstallStore().listen()` in setup, `<UpdateSnackbar />` after `<v-main>`; `web/src/views/OnboardingView.vue`: `<InstallCard class="mb-4" />` after the intro; `web/src/views/SettingsView.vue`: the store and an `app-section` with the `install.title` heading and the card, `v-if="install.visible"`, before System status; `web/src/views/__tests__/SettingsView.spec.js`: `mountWithLocale` also returns `pinia`, new test; `web/src/views/__tests__/OnboardingView.spec.js`: new test
- Decisions: `App.vue` calls `useInstallStore().listen()` in one statement, as no other line needs the store
- Tests: T6 (Settings: no `app-section` in jsdom without an event; with one, `install-card` inside `app-section`), T7 (Onboarding: with an event, `install-card` is visible). Both set the event after mounting; the store is reactive, so the card appears after `flushPromises`
- Review focus: `SettingsView.vue` grows by 8 lines and stays over VUE-1's limit (TD-member-settings-ui-F1, as planned); the existing specs' DOM queries are unchanged because the card and section render nothing in jsdom
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix api test` | 188 passed, 0 failed (no API change in this task; see Notes) |
| test: `npm --prefix web run test:unit -- --run` | 249 passed, 0 failed (241 before; 34 files) |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built; PWA `generateSW`, precache 47 entries (1493.67 KiB) |
| R1: the plan's `node -e` manifest command | `Household Cleaning Cleaning / standalone #0f766e #f8fafc`, icons 64, 192, 512 and maskable 512; `ls web/dist` shows every icon, `favicon.ico`, `logo.svg`, `sw.js`, `workbox-*.js` |
| R2: `grep … web/dist/index.html` | `apple-touch-icon`, `manifest.webmanifest`, `theme-color` |
| R3: `grep … web/dist/sw.js` | `denylist:[/^\/api\//]`; `registerRoute` count 1 |

## Notes for testing

- The worker exists only in the build: `npm --prefix web run build`, then `npm --prefix web run preview` (port 4173, with the `/api` proxy to the API on 3000) and `npm --prefix api run dev` with the emulators or the real project.
- Not tried in this phase: the two procedures below come from the plugin's and the browsers' documented behavior; treat them as a starting point.
- Install button: Chrome or Edge on desktop or Android shows it after the browser fires `beforeinstallprompt` (the worker must be active). iOS steps: Safari on iPhone or iPad. Firefox desktop and Safari on a Mac show no card and no Settings "App" section.
- Update offer: build, open the preview, change any text, build again and reload the page once; the snackbar appears at the top, and Reload loads the new version.
- Dev mode (`npm --prefix web run dev`), checked once: `/` has the injected icon, apple-touch-icon and theme-color links, `/favicon.ico` and `/apple-touch-icon-180x180.png` are served, and `virtual:pwa-register/vue` resolves to the plugin's no-op dev module (no worker in dev).
- The first API test run of this session failed once in `households.test.js`; its failure output was not captured, so the cause is unknown. It left a Firestore emulator on port 8080; after stopping it, the next run passed 188/188. The task changes no API file.
