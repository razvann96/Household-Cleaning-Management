---
task: pwa-install
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Installable PWA

## Summary

Add `vite-plugin-pwa` 2.0.0 to the web build: a manifest, icons generated from the starter's `logo.svg`, and a Workbox `generateSW` worker that precaches only the app shell and never touches `/api/`. A `prompt`-type registration feeds an `UpdateSnackbar` in the shell. A small Pinia store catches `beforeinstallprompt` at app start, and decides what to show (Install button, iOS steps or nothing); an `InstallCard` on Onboarding and a Settings "App" section render only when there is something to show.

## Context

- `web/vite.config.js`: plugins `vue`, `vuetify`, `vueDevTools`; `server.proxy` `/api` only. `vitest.config.js` merges it, so every plugin also loads in the tests.
- `git show starter:ui/vite.config.js`: the PWA block to port (`autoUpdate` changes to `prompt`). `starter:ui/public/logo.svg`: 5-line SVG, `#0f766e`.
- `web/index.html`: a hand-written `<link rel="icon" href="/favicon.ico">`; `web/public/favicon.ico` is the create-vue icon. Both collide with the generated `favicon.ico` and the injected head links (`pwaAssets.includeHtmlHeadLinks` and `injectThemeColor`, both `true` by default).
- `virtual:pwa-register/vue` (2.0.0 types): `useRegisterSW(options)` returns `{ needRefresh, offlineReady, updateServiceWorker(reloadPage?) }`. `reloadPage` has been unused since 0.13.2: the call always reloads.
- `web/src/App.vue`: the shell, mounted by `App.spec.js` with a real Pinia. `SettingsView.vue` (251 lines, TD-member-settings-ui-F1) and `OnboardingView.vue` are mounted by their specs with `createAppI18n`, `createAppVuetify`, a router and Pinia.
- `web/src/i18n/__tests__/locales.spec.js`: each `locales/<feature>/` holds `ro.json` and `en.json` with one top-level key named after the folder and the same keys in both. It covers R9 for a new `install` folder.
- jsdom has no `window.matchMedia`, no `navigator.standalone` and no `navigator.serviceWorker`; its user agent contains `jsdom` (not iOS).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json` (+ lock) | modify | dev: `vite-plugin-pwa@2.0.0`, `@vite-pwa/assets-generator@2.0.0`; runtime: `workbox-window@7.4.1` |
| 2 | `web/vite.config.js` | modify | `VitePWA` block; `preview.proxy` |
| 3 | `web/index.html` | modify | remove the hand-written favicon link (the plugin injects the head links) |
| 4 | `web/public/logo.svg` | create | ported from the starter, the source of every icon |
| 5 | `web/public/favicon.ico` | delete | replaced by the generated one |
| 6 | `web/src/stores/install.js` | create | `useInstallStore` (caught prompt event, `mode`, `visible`, `listen`, `install`) and pure `installMode` |
| 7 | `web/src/components/InstallCard.vue` | create | Install button, iOS steps or nothing |
| 8 | `web/src/components/UpdateSnackbar.vue` | create | "New version available" + Reload |
| 9 | `web/src/App.vue` | modify | call `install.listen()` in setup; render `<UpdateSnackbar />` |
| 10 | `web/src/views/OnboardingView.vue` | modify | `<InstallCard />` under the intro |
| 11 | `web/src/views/SettingsView.vue` | modify | new "App" section with `<InstallCard />`, rendered only when `install.visible` |
| 12 | `web/src/i18n/locales/install/{ro,en}.json` | create | the `install` texts |
| 13 | `web/vitest.setup.js` | modify | global mock of `virtual:pwa-register/vue` (test file) |

## Steps

### Step 1. Dependencies

`npm --prefix web install -D vite-plugin-pwa@2.0.0 @vite-pwa/assets-generator@2.0.0`, then `npm --prefix web install workbox-window@7.4.1`. `workbox-window` goes in `dependencies` because the browser bundle imports it through the virtual module.

### Step 2. Build configuration

`git show starter:ui/public/logo.svg > web/public/logo.svg`; delete `web/public/favicon.ico`; remove the `<link rel="icon" …>` line from `web/index.html`. In `vite.config.js`, add `VitePWA` after `vuetify()` and extract the proxy so `preview` matches `dev`:

```javascript
const apiProxy = { "/api": "http://localhost:3000" };
// …
VitePWA({
  registerType: "prompt", // the member chooses when to reload (scope: prompt, not autoUpdate)
  // Icons, favicon.ico and apple-touch-icon come from this SVG; head links and theme-color are injected.
  pwaAssets: { image: "public/logo.svg", preset: "minimal-2023", overrideManifestIcons: true },
  manifest: { /* as in the starter: name, short_name, description, lang "ro", start_url "/",
                 display "standalone", theme_color "#0f766e", background_color "#f8fafc" */ },
  workbox: {
    globPatterns: ["**/*.{js,css,html,ico,png,svg}"], // the app shell only
    // API calls are never cached (no runtimeCaching) and never answered with index.html.
    navigateFallbackDenylist: [/^\/api\//],
  },
}),
// …
server: { proxy: apiProxy }, // same origin, no CORS (SEC-8)
preview: { proxy: apiProxy }, // the built app with its worker talks to the local API
```

No `devOptions`: the worker runs only in the build and `vite preview` (scope: out of scope in dev). Under Vitest, the plugin stays in the config. Fallback, only if `vitest run` fails to start or to resolve the virtual module with it: build the plugin list with `process.env.VITEST ? [] : [VitePWA(…)]` and, in `vitest.config.js`, alias `virtual:pwa-register/vue` to a stub `web/src/__tests__/pwaRegisterStub.js` that exports `useRegisterSW`. Record the choice in `dev-log.md`.

### Step 3. Install store (VUE-2)

The install state lives in a Pinia setup store, not in the card. The event can fire before a lazy page mounts the card, it must outlive the card, and two pages show it. A store per Pinia instance also keeps the tests independent (TEST-4, like the i18n factory).

```javascript
// Pure (JS-8): what the card shows.
export function installMode({ hasPrompt, userAgent, maxTouchPoints, standalone }) {
  if (standalone) return "installed";
  if (hasPrompt) return "prompt";
  // iPadOS Safari reports a Mac user agent; only touch tells it apart.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

export const useInstallStore = defineStore("install", () => {
  const promptEvent = shallowRef(null);
  // Read once, when the store is created: these do not change during a visit (JS-9: `?.` for jsdom).
  const standalone =
    window.matchMedia?.("(display-mode: standalone)").matches === true || navigator.standalone === true;
  const env = { userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0, standalone };
  const mode = computed(() => installMode({ ...env, hasPrompt: Boolean(promptEvent.value) }));
  // The card and the Settings section both hide on "installed" and "none" (R7).
  const visible = computed(() => mode.value === "prompt" || mode.value === "ios");
  let listening = false;
  function listen(target = window) {
    if (listening) return; // App mounts once; the tests mount it many times
    listening = true;
    target.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault(); // keep it for our button instead of the browser's mini-bar
      promptEvent.value = event;
    });
    target.addEventListener("appinstalled", () => { promptEvent.value = null; });
  }
  async function install() {
    const event = promptEvent.value;
    promptEvent.value = null; // a prompt event can be used only once
    await event?.prompt();
  }
  return { promptEvent, mode, visible, listen, install };
});
```

`mode` and `visible` live in the store, not in the card, so that `SettingsView` can hide its whole "App" section with the card (critique C1). The environment is read when the store is first used, so a test sets `matchMedia` or the user agent before its first `useInstallStore(pinia)` call or mount. After `appinstalled`, the event is cleared and the card hides (mode `none`, or `ios` on Apple devices, where `appinstalled` does not fire).

### Step 4. InstallCard.vue

`<script setup>`: `const store = useInstallStore()`. Template: `v-if="store.visible"` on a `v-card variant="outlined"`, `data-testid="install-card"`, with the title `install.cardTitle` and an intro. With `store.mode === 'prompt'`, show a `v-btn color="primary" min-height="44" data-testid="install-button" @click="store.install()"`; otherwise an `<ol data-testid="install-ios-steps">` with two translated steps (Share, then Add to Home Screen). About 40 lines. Every text comes from `t("install.…")` (VUE-5).

### Step 5. UpdateSnackbar.vue

`const { needRefresh, updateServiceWorker } = useRegisterSW();` Render `<v-snackbar v-model="needRefresh" timeout="-1" location="top" data-testid="update-snackbar">` with `t("install.update.message")` and an action `v-btn min-height="44" data-testid="update-reload" @click="updateServiceWorker(true)"`. `timeout -1`: the offer stays until the member acts; `location="top"`: it never covers Today's Undo snackbar (D101, bottom). Closing it without reloading only sets `needRefresh` to false, and the new version loads at the next visit. Ignore `offlineReady` (no offline feature, scope). About 25 lines.

### Step 6. Shell and pages

- `App.vue`: `const install = useInstallStore(); install.listen();` in setup, and `<UpdateSnackbar />` after `<v-main>` inside `<v-app>`.
- `OnboardingView.vue`: `<InstallCard class="mb-4" />` after the intro paragraph.
- `SettingsView.vue`: `const install = useInstallStore();` and a `<section v-if="install.visible" class="mb-6" data-testid="app-section">` with `<h2 class="text-h6 mb-2">{{ t("install.title") }}</h2>` and `<InstallCard />`, before "System status". Installed apps and browsers without an install path (desktop Firefox, Safari on a Mac) get no empty heading (R7, C1). About 8 lines: the page stays over VUE-1's 200-line limit, and TD-member-settings-ui-F1 keeps its follow-up (no split here).

### Step 7. Texts

`locales/install/ro.json` and `en.json`, root key `install`: `title` (Settings heading: RO "Aplicația" / EN "App"), `cardTitle` (RO "Instalează aplicația" / EN "Install the app"), `intro` (install it to open from the home screen, in its own window), `button` ("Instalează" / "Install"), `ios.intro`, `ios.share` (tap Share, the square with an arrow), `ios.add` ("Adaugă pe ecranul principal" / "Add to Home Screen"), `update.message` ("Este disponibilă o versiune nouă" / "New version available"), `update.reload` ("Reîncarcă" / "Reload").

### Step 8. Test setup

In `vitest.setup.js`: `vi.mock("virtual:pwa-register/vue", () => ({ useRegisterSW: vi.fn(() => ({ needRefresh: ref(false), offlineReady: ref(false), updateServiceWorker: vi.fn() })) }))`, with `ref` imported from `vue`. Every spec that renders `App` gets a worker-free stub; the snackbar spec overrides the return value with `vi.mocked(useRegisterSW).mockReturnValueOnce(…)`.

## Interfaces and data

- UI: Onboarding gets an install card under the intro. Settings gets a section "Aplicația / App" with the card. The whole shell gets an update snackbar with Reload.
- Store `install`: `promptEvent` (event or `null`), `mode`, `visible` (computed), `listen(target?)`, `install()`. Pure `installMode(...)` → `"installed" | "prompt" | "ios" | "none"`.
- Build output: `dist/manifest.webmanifest`, `dist/sw.js`, `dist/workbox-*.js`, icons `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, `favicon.ico`, `logo.svg`.
- Dependencies: runtime `workbox-window` 7.4.1; dev `vite-plugin-pwa` 2.0.0, `@vite-pwa/assets-generator` 2.0.0. No API or data change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/components/__tests__/InstallCard.spec.js` | with a fake event `{ preventDefault, prompt: vi.fn() }` set on `useInstallStore(pinia).promptEvent`, Install shows with `install.button` from `en.json`; a click calls `prompt` once and the button disappears | R5, R9 | new |
| T2 | same | with an iPhone user agent (`vi.spyOn(Navigator.prototype, "userAgent", "get")`, set before the store is created, restored in `afterEach`) and no event, the iOS steps show with the `install.ios.*` texts of `en.json`, and no Install button | R6, R9 | new |
| T3 | same | with `window.matchMedia = () => ({ matches: true })` (assigned directly and deleted in `afterEach`; not `vi.stubGlobal`, whose `unstubAllGlobals` would also drop the setup's Vuetify stubs), assigned before the store is created, and an event present, the card renders nothing | R7 | new |
| T4 | `web/src/stores/__tests__/install.spec.js` | `listen()`, then a dispatched `beforeinstallprompt` is stored and its default prevented; then `appinstalled` clears it | R5 | new |
| T5 | `web/src/components/__tests__/UpdateSnackbar.spec.js` | with `needRefresh` true (mounted with `attachTo: document.body`), the snackbar, teleported to `<body>`, shows `install.update.message` of `en.json` (queried in `document.body` as `TodayView.spec.js` does); a click on Reload calls `updateServiceWorker` once with `true` | R4, R9 | new |
| T6 | `web/src/views/__tests__/SettingsView.spec.js` | `mountWithLocale` also returns its `pinia` (additive, no assertion changes, TEST-7); with a fake event set on `useInstallStore(pinia).promptEvent`, `install-card` is inside `app-section`; without an event (jsdom: not iOS, not standalone), `app-section` does not exist | R8, R7 | new test in existing file |
| T7 | `web/src/views/__tests__/OnboardingView.spec.js` | `mountView` already returns `pinia`; with a fake event set in its install store, `install-card` is visible | R8 | new test in existing file |
| T8 | `web/src/i18n/__tests__/locales.spec.js` | the new `install` folder has the same keys in both languages under `install` | R9 | existing |

Commands: test and lint from `AGENTS.md`, then build (`npm --prefix web run build`). Checks without a unit test, run after the build:

- R1: `node -e "const m=JSON.parse(require('node:fs').readFileSync('web/dist/manifest.webmanifest','utf8'));console.log(m.name,m.short_name,m.start_url,m.display,m.theme_color,m.background_color,m.icons.map(i=>i.src+' '+i.sizes+' '+(i.purpose??'')))"`. It prints the fields, with icons 192, 512 and maskable 512, and `ls web/dist` shows each named icon file.
- R2: `grep -oE "manifest.webmanifest|apple-touch-icon|theme-color" web/dist/index.html | sort -u` prints the 3 names.
- R3: `grep -o 'denylist:\[[^]]*\]' web/dist/sw.js` prints the `/api/` regex, and `grep -o "registerRoute" web/dist/sw.js | wc -l` prints 1 (the `NavigationRoute`; the precache uses `precacheAndRoute`). In task-testing: `npm --prefix web run preview` with the API up, then in DevTools → Application, the worker is active, the `/api/` requests show "from network" and Cache Storage has no `/api/` entry.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| None. The iOS standalone sign-in limit becomes a known issue (scope follow-up) | — | `pwa-standalone-sign-in` |

## Size

- Production code: about 200 changed lines. That is config about 35, store about 48, InstallCard about 40, UpdateSnackbar about 25, App, Onboarding and Settings about 14, locales about 32, plus `logo.svg` (5) and `index.html` (−1). New runtime dependency: `workbox-window`.
- Files: 10 production files (#2–#4, #6–#12, the locale pair counted as one), plus `package.json` with its lock, a deleted binary favicon and the test setup.
- Increment budget: fits.

## Risks

- Stale code after a deploy: `prompt` + snackbar (R4), and `sw.js` is not precached. Vite's hashed assets keep old and new apart.
- A worker answering `/api/` with `index.html` or a cache: the denylist and no `runtimeCaching`, checked in R3.
- Precache: Workbox skips files over 2 MiB; the largest chunk today is 0.97 MB (`index-*.js`), so the shell is fully precached.
- `pwaAssets` needs `sharp` (native, through the assets generator). If the install fails on Windows, stop and report it; do not hand-make the icons.
- The plugin under Vitest slows or breaks the run: the fallback in Step 2.
- Existing specs: the card and the Settings section render nothing in jsdom without an event (not iOS, not standalone), so their DOM queries do not change.

## Changes since the previous version

| Change | Why |
| --- | --- |
| `mode` and `visible` move from the card into the install store; the card reads `store.visible` and `store.mode` | C1: Settings needs the same decision to hide its section |
| Settings "App" section gets `v-if="install.visible"` | C1: no bare heading when installed or without an install path (R7) |
| T6 also checks that `app-section` is absent without an install path | C1 |
| The card's title uses a new key `install.cardTitle`; `install.title` stays the Settings heading | critique suggestion: no repeated word |
| T2 spies on `Navigator.prototype`; T2 and T3 set the environment before the store is created | critique suggestion; the store reads the environment once |
