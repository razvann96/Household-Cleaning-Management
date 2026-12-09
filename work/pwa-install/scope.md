---
task: pwa-install
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: pwa-install
roadmap_item: pwa-install
---

# Scope: Installable PWA

## Goal

A member can install the web app on a phone or desktop (own icon, own window) from an install step in onboarding or Settings, with iPhone instructions; an installed app offers to reload when a new version is deployed.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | The production build serves a web app manifest (name, short name, Romanian description, `start_url` `/`, `display: standalone`, theme and background colours, icons 192, 512 and maskable 512) | Given `npm --prefix web run build`, when `dist/` is inspected, then it holds `manifest.webmanifest` with these fields and the icon files it names exist |
| R2 | Icons, favicon and the iPhone `apple-touch-icon` are generated at build from the starter's `logo.svg` (ported to `web/public/`) | Given the build, then `dist/index.html` links the manifest, the `apple-touch-icon` and a `theme-color` meta |
| R3 | A service worker precaches only the app shell (built JS, CSS, HTML, icons) and never handles `/api/` requests, neither as cache nor as navigation fallback | Given the built app in `vite preview`, when an API call is made with the worker active, then it reaches the network (no cache entry for `/api/`), and the generated worker's config denies `/api/` for the navigation fallback |
| R4 | When a new worker is waiting, a snackbar says "New version available" with a Reload button that activates it and reloads the page | Given a waiting worker (`needRefresh` true in a unit test), then the snackbar shows, and a click on Reload calls the update function with reload |
| R5 | An install card offers an Install button when the browser fires `beforeinstallprompt` (Chrome, Edge, Android) and calls `prompt()` on click | Given a captured `beforeinstallprompt` event, when Install is clicked, then the event's `prompt()` is called once and the button hides afterwards |
| R6 | On iPhone or iPad Safari (no `beforeinstallprompt`), the card shows the steps Share → Add to Home Screen instead of a button | Given an iOS user agent and no prompt event, then the card shows the translated iOS steps and no Install button |
| R7 | The card is hidden when the app already runs installed (`display-mode: standalone` or `navigator.standalone`) or when no install path exists | Given standalone mode, then the card renders nothing |
| R8 | The card appears on the onboarding page and in a new "App" section of Settings | Given a signed-in member, when Onboarding or Settings opens on a supported browser, then the install card is visible |
| R9 | All new text exists in Romanian and English | Given each locale, then every new key resolves (no missing-key warning in the tests) |

## Out of scope

- Offline check-off and any caching of API data (brief: v2).
- Web push and notifications (`daily-digest`).
- Sign-in inside an iPhone home-screen app (see Known issue below); a separate dismiss/"don't show again" state for the card.
- Service worker in `npm run dev` (it runs only in the build and `vite preview`).

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `vite-plugin-pwa` 2.0.0 (Workbox `generateSW`, `registerType: "prompt"`) | used by the starter; supports Vite 8; manifest, precache list and registration generated; `@vite-pwa/assets-generator` makes the icons | adds `workbox-window` at runtime (for the update prompt) | chosen |
| Hand-written manifest and service worker | no dependency | hand-maintained precache list and update logic, easy to get wrong | rejected |
| `registerType: "autoUpdate"` | no UI | user's choice: prompt to reload | rejected |
| `signInWithRedirect` when installed | fixes iOS standalone sign-in | needs the app on the Firebase auth domain (only after `deploy`); third-party storage limits | rejected for now, follow-up |

Sources:

- https://www.npmjs.com/package/vite-plugin-pwa (2.0.0, peer `vite ^8.0.0`)
- https://vite-pwa-org.netlify.app/guide/change-log
- https://github.com/vite-pwa/vite-plugin-pwa/issues/923 (Vite 8 peer support)
- https://github.com/firebase/firebase-js-sdk/issues/77 (popup sign-in in iOS home-screen apps)
- https://developer.apple.com/forums/thread/737188 (popups in standalone PWAs)

## Constraints and assumptions

- New runtime dependency: `workbox-window` (through `virtual:pwa-register`); `vite-plugin-pwa` and `@vite-pwa/assets-generator` are build tools.
- The starter's `vite.config.js` PWA block is the base (`git show starter:ui/vite.config.js`), adapted (prompt instead of autoUpdate).
- `vite preview` gets the same `/api` proxy as `dev`, so the built app can be tested locally; installability needs `localhost` or HTTPS.
- Theme colour `#0f766e` as in the starter's logo; the Vuetify theme is unchanged.

## Impact

- Code areas touched: `web/vite.config.js`, `web/index.html`, `web/public/logo.svg`, a new install card component and a small install-state module, an update snackbar (in `App.vue` or its own component), `OnboardingView.vue`, `SettingsView.vue`, the RO/EN locale files.
- Blast radius: medium: a service worker serves every page once installed; a wrong cache rule could serve stale app code or API data (R3, R4 guard this).
- Increment budget: fits (about 200–250 production lines, about 10 files, one runtime dependency).

## Split and placeholders

None.

## Follow-ups

- pwa-standalone-sign-in: Google sign-in inside the iPhone home-screen app (`signInWithRedirect` when standalone), together with or after `deploy`; known issue recorded by this task (the installed iOS app has its own storage, so a Safari session does not carry over).

## Open questions

- None
