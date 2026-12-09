---
task: pwa-install
artifact: pr
branch: pwa-install
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/40
---

# feat(install): make the web app an installable PWA

## Summary

A member can install the web app on a phone or desktop (own icon, own window) from an install card on the onboarding page or in a new "App" section of Settings. Chrome, Edge and Android get an Install button that opens the browser's dialog; iPhone and iPad Safari get the Share → Add to Home Screen steps. An installed app offers to reload when a new version is deployed. The service worker precaches only the app shell and never touches `/api/`.

## Changes

- Dependencies: `workbox-window` (the only new runtime dependency, used by the update prompt); `vite-plugin-pwa` 2.0.0 and `@vite-pwa/assets-generator` 2.0.0 as build tools.
- `web/vite.config.js`: `VitePWA` with `registerType: "prompt"`, the manifest (name, short name, Romanian description, `start_url` `/`, standalone, theme `#0f766e`), icons generated from `public/logo.svg`, Workbox `generateSW` precaching the built shell, `/api/` denied for the navigation fallback and no runtime caching; `vite preview` gets the same `/api` proxy as `dev`.
- `web/public/logo.svg` ported from the starter as the source of every icon, favicon and `apple-touch-icon`; the old `favicon.ico` and its hand-written link in `index.html` removed.
- `web/src/stores/install.js`: `useInstallStore` keeps the captured `beforeinstallprompt` event and derives `mode` (`prompt`, `ios` or none) and `visible` (false when the app already runs standalone).
- `web/src/components/InstallCard.vue`: Install button or the iOS steps, or nothing.
- `web/src/components/UpdateSnackbar.vue`: "New version available" with Reload, which activates the waiting worker and reloads.
- `App.vue` listens for the install events and renders the snackbar; `OnboardingView.vue` shows the card; `SettingsView.vue` gets an "App" section, rendered only when an install path exists.
- Texts `install` in Romanian and English.
- Tests: `install.spec.js`, `InstallCard.spec.js`, `UpdateSnackbar.spec.js`, a new test each in `SettingsView.spec.js` and `OnboardingView.spec.js`; `vitest.setup.js` mocks `virtual:pwa-register/vue`.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix web run lint
npm --prefix web run build
```

Manual checks (from the test report), with the API running and `npm --prefix web run preview`:

- `web/dist/manifest.webmanifest` has the name, Romanian description, `start_url` `/`, standalone, colours and the 192, 512 and maskable 512 icons; `dist/index.html` links the manifest, `apple-touch-icon` and `theme-color`.
- With the worker active, `fetch('/api/health')` and a navigation to `/api/health` reach the network; Cache Storage holds one precache (47 entries) and nothing under `/api/`.
- Rebuild with a change and reload: "New version available" with Reload appears at the top; Reload loads the new bundle.
- Chromium fires `beforeinstallprompt`; Onboarding and Settings then show the card, and Install calls `prompt()` once and hides the card.
- With an iPhone Safari user agent at 360 px: the iOS steps, no Install button, no horizontal scroll, in Romanian and English.
- In `display-mode: standalone`: no card and no "App" section.

Results: web 249 passed, API 188 passed, lint clean, build succeeds (precache 47 entries).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 2 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None introduced. Two minor review findings accepted as known issues: `/__/` (Firebase Hosting's reserved paths) is not yet in the navigation-fallback denylist, needed once the worker runs on a Firebase-hosted origin (`deploy` or `pwa-standalone-sign-in`); the update snackbar cannot be dismissed without reloading.

## Follow-ups

- pwa-standalone-sign-in: Google sign-in inside the iPhone home-screen app (`signInWithRedirect` when standalone), with or after `deploy`.
- The API test suite occasionally hangs or fails one file and passes on a rerun (outside this task); to be recorded in `docs/KNOWN_ISSUES.md`.
