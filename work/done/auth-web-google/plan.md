---
task: auth-web-google
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Google sign-in in the web app

## Summary

The web app gets Firebase Authentication (`firebase` 13.4.0, Auth only). A lazy `firebase.js` starts the app and connects to the Auth emulator in development. A Pinia auth store handles the auth state, popup sign-in (then `PUT /api/me`) and sign-out. `http.js` adds the ID token to every request. A public `/sign-in` page is added, the five app pages get `requiresAuth` and an exported `beforeEach` guard, and the navigation shows the user and a sign-out button. This closes KI-auth-api-1 and TD-web-foundation-F1.

## Context

- `web/src/api/http.js`: `request`, `get`, `ApiError` (status 0 = no response). Every spec but `http.spec.js` mocks `get`, so only `http.spec.js` runs the real `request`.
- `web/src/router/index.js`: exports `routes`; specs build their own router from it, so a guard registered only on the default router would never run in tests: the guard is exported.
- `App.vue`, `AppNavigation.vue`: the navigation (with `LanguageSwitcher`) is on every page; `App.spec.js` expects four sidebar links on `/` and on not-found.
- API (auth-api): `PUT /api/me` (body ignored) answers 201 or 200. The dev API accepts emulator tokens only for project `demo-household-cleaning`.
- Locales: one top-level key per `locales/<feature>/` folder, checked by `locales.spec.js` (D16).
- `README.md` (R9) is written by task-doc-updates, as in earlier tasks (`AGENTS.md`); this plan lists the manual steps it must contain (Tests).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json`, `web/package-lock.json` | modify | `firebase@^13.4.0` (the one runtime dependency) |
| 2 | `web/src/firebase.js` | create | lazy `getAppAuth()`, pure `firebaseOptions(env)` and `emulatorUrl(env)` (R1) |
| 3 | `web/src/stores/auth.js` | create | `useAuthStore`: `user`, `ready`, `init`, `signIn`, `signOut` (R2, R3) |
| 4 | `web/src/api/http.js` | modify | bearer token per request, `put`, comment fix TD-web-foundation-F1 (R4) |
| 5 | `web/src/router/index.js` | modify | `/sign-in` route, `requiresAuth` on 5 routes, exported `authGuard` and `safeRedirect` (R6, R7) |
| 6 | `web/src/views/SignInView.vue` | create | Google button, translated errors, language switcher (R3, R5) |
| 7 | `web/src/components/AppNavigation.vue` | modify | user name and sign-out button (R8) |
| 8 | `web/src/App.vue` | modify | `AppNavigation` only when `auth.user` is set |
| 9 | `web/src/i18n/locales/auth/{ro,en}.json` | create | sign-in texts and errors (VUE-5) |
| 10 | `web/.env.example` | modify | `VITE_FIREBASE_*` and the emulator host (R9) |

## Steps

### Step 1. Dependency and `firebase.js` (R1, VUE-8, SEC-12)

`npm --prefix web install firebase@^13.4.0`; import only `firebase/app` and `firebase/auth`. Nothing runs at import time, so specs that import `http.js` start no SDK; `env` is a parameter (JS-8), so tests cover the production case.

```js
export function firebaseOptions(env) {
  return { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID };
}
// Development only: a production build never talks to the emulator, even if the variable is set.
export function emulatorUrl(env) {
  const host = env.VITE_FIREBASE_AUTH_EMULATOR_HOST?.trim();
  return env.DEV && host ? `http://${host}` : null;
}
let auth = null;
export function getAppAuth() {
  if (!auth) {
    auth = getAuth(initializeApp(firebaseOptions(import.meta.env)));
    // Literal `import.meta.env.DEV`: Vite replaces it with `false` in a build, so the branch is dropped.
    if (import.meta.env.DEV) {
      const url = emulatorUrl(import.meta.env);
      if (url) connectAuthEmulator(auth, url, { disableWarnings: true });
    }
  }
  return auth;
}
```

`connectAuthEmulator(auth, "http://127.0.0.1:9099")` follows the documented form (firebase.google.com/docs/emulator-suite/connect_auth). Passing the whole `import.meta.env` makes Vite inline every `VITE_*` value into the bundle, the emulator host included when `.env.local` sets it; these values are public (SEC-6), so the build check below observes behavior, not bundle text.

### Step 2. Auth store (R2, R3, VUE-2, SEC-3)

`user` is a plain `{ uid, displayName, email }` object. It never holds the Firebase `User`, which would become a reactive proxy and could leak the token. `init()` is idempotent and returns one promise that resolves on the first auth state. All the state below, `firstState` included, lives inside the setup function of `defineStore`, so each Pinia instance (each test) gets its own promise.

```js
const user = ref(null);
const ready = ref(false);
let firstState = null;
function init() {
  firstState ??= new Promise((resolve) => {
    onAuthStateChanged(getAppAuth(), (firebaseUser) => {
      user.value = firebaseUser ? pickUser(firebaseUser) : null;
      ready.value = true;
      resolve();
    });
  });
  return firstState;
}
async function signIn() {
  await signInWithPopup(getAppAuth(), new GoogleAuthProvider());
  try {
    await put("/me"); // creates or refreshes the profile (auth-api)
  } catch (error) {
    await signOut(); // R3: no half-signed-in user without a profile
    throw error;
  }
}
async function signOut() { await firebaseSignOut(getAppAuth()); user.value = null; }
```

The listener sets `user` before `PUT /api/me` answers. So the sign-in page navigates only after `signIn()` resolves and never watches `user` (R3).

### Step 3. `http.js` (R4, VUE-3)

- Import `getAppAuth` from `@/firebase.js`, never the store (no cycle with the store's `put`).
- Inside the existing `try` around `fetch`, before the call: `const current = getAppAuth().currentUser; if (current) init.headers.Authorization = \`Bearer ${await current.getIdToken()}\`;`, so a `getIdToken()` rejection becomes `ApiError(0)` like a network failure. The token is never stored (SEC-3) or logged.
- Add `export const put = (path, body) => request("PUT", path, body);`; fix the comment (TD-web-foundation-F1): "the dev proxy answers a stopped API with an error status and no JSON body".

### Step 4. Router (R6, R7, VUE-4)

- Add `{ path: "/sign-in", name: "sign-in", component: () => import("../views/SignInView.vue") }`, which is public. The not-found route stays public.
- Merge `requiresAuth: true` into the `meta` of `today`, `rooms`, `room`, `history` and `settings`, keeping `titleKey`.
- Export both functions below and call `router.beforeEach(authGuard)` on the default router. Tests add the guard to their own router.

```js
// Only an internal path: "//host" and "/\host" are protocol-relative URLs in browsers (R7).
export function safeRedirect(value) {
  return typeof value === "string" && value.startsWith("/") &&
    !value.startsWith("//") && !value.startsWith("/\\") ? value : "/";
}
export async function authGuard(to) {
  const auth = useAuthStore();
  await auth.init(); // waits for the first auth state, so a reload keeps the page
  if (to.meta.requiresAuth && !auth.user) {
    return { name: "sign-in", query: { redirect: to.fullPath } };
  }
  if (to.name === "sign-in" && auth.user) return { name: "today" };
}
```

### Step 5. Sign-in page (R3, R5, VUE-1, VUE-5, VUE-6)

- `BasePage` (`auth.title`), an intro (`auth.intro`), one `v-btn` (`auth.google`, `size="large"`, at least 44 px, `:loading="pending"`) and a `LanguageSwitcher` (a signed-out user has no navigation).
- On click: `pending = true; errorKey = null`; `await auth.signIn()`; `await router.replace(safeRedirect(route.query.redirect))`; on error `errorKey = signInErrorKey(error)`; `finally` `pending = false`.
- Local `signInErrorKey`: `"auth.error.popup"` for `auth/popup-closed-by-user`, `auth/cancelled-popup-request`, `auth/popup-blocked`; `"auth.error.failed"` for anything else (an `ApiError` from `PUT /me` included). Shown with `BaseState type="error"` (`role="alert"`); `error.message` never.

### Step 6. Shell and navigation (R8)

- `App.vue`: `<AppNavigation v-if="auth.user && route.name !== 'sign-in'" />` (`useRoute`). The sign-in page and a signed-out not-found page have no navigation; the route condition hides it while `PUT /api/me` runs after the popup, so no link can be clicked before the profile exists.
- `AppNavigation.vue`: `name = auth.user.displayName ?? auth.user.email`; `signOut()` awaits `auth.signOut()`, then `router.push({ name: "sign-in" })`. Desktop: the drawer's `#append` shows the name (`text-truncate`), a `v-btn variant="text" data-testid="sign-out"` (`auth.signOut`), then the switcher. Mobile: the app bar shows the name (`text-truncate`, a max width so 360 px fits) and the same button before the switcher. The file stays under 200 lines (VUE-1).

### Step 7. Texts and configuration

- `auth/{ro,en}.json` under `auth`: `title`, `intro`, `google`, `signOut`, `error.popup`, `error.failed` (ro: "Autentificare", "Intră cu contul Google pentru a vedea treburile casei.", "Continuă cu Google", "Ieșire", "Fereastra Google s-a închis sau a fost blocată. Încearcă din nou.", "Autentificarea nu a reușit. Încearcă din nou.").
- `.env.example`: replace the stale comment, keep `VITE_DEMO_HOUSEHOLD_ID=` (TD-rooms-chores-views-1) and add:

```ini
# Firebase web configuration (public, SEC-6). For the emulators the API key can be any string,
# but the project ID must be the emulators' project, or the API rejects the token (401).
VITE_FIREBASE_API_KEY=demo-key
VITE_FIREBASE_AUTH_DOMAIN=demo-household-cleaning.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=demo-household-cleaning
# Development only: the Auth emulator. Remove it to use the real project.
VITE_FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
```

## Interfaces and data

- Screens: public `/sign-in`; the app pages redirect a signed-out user to `/sign-in?redirect=<path>`; the navigation shows the user's name and a sign-out button.
- HTTP client: `Authorization: Bearer <ID token>` on every request while signed in; new `put(path, body)`. `PUT /api/me` after each popup sign-in; the API is unchanged.
- Configuration: `VITE_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `VITE_FIREBASE_AUTH_EMULATOR_HOST` (dev only). New runtime dependency: `firebase` ^13.4.0 (npm latest, checked 2026-12-05). No data model changes.

## Tests

The Firebase fakes: `vi.mock("firebase/auth")` provides `onAuthStateChanged`, which calls the callback with the test's user in a microtask, plus `signInWithPopup`, `signOut` and `GoogleAuthProvider`. `vi.mock("@/firebase.js")` provides `getAppAuth: () => fakeAuth` (TEST-5).

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/__tests__/firebase.spec.js` | `emulatorUrl`: dev with host gives `http://127.0.0.1:9099`; `DEV: false` with host gives `null`; blank host gives `null` (`it.each`) | R1 | new |
| T2 | `web/src/stores/__tests__/auth.spec.js` | `init()` resolves on the first auth state; `user` is `{ uid, displayName, email }` and `ready` is true | R2 | new |
| T3 | same | `signOut()` calls Firebase `signOut` and clears `user` | R2 | new |
| T4 | same | `signIn()` calls `signInWithPopup`, then `put("/me")` | R3 | new |
| T5 | same | `put` rejects (`ApiError(500)`): `signIn()` rejects, Firebase `signOut` is called and `user` is `null` | R3 | new |
| T6 | `web/src/api/__tests__/http.spec.js` | signed in: `Authorization: Bearer tok`; signed out (`currentUser: null`): no header | R4 | new (file mocks `@/firebase.js`) |
| T7 | same | `getIdToken` rejects: `ApiError` with status 0 (a few lines; reuses T6's fake) | R4 | new |
| T8 | `web/src/router/__tests__/guard.spec.js` | the router uses `routes` plus `authGuard`. Signed out, `/rooms` goes to `/sign-in?redirect=/rooms`. Signed in, `/rooms` stays on `/rooms` (reload). Signed in, `/sign-in` goes to `/` | R6 | new |
| T9 | same | `safeRedirect`: `/rooms` is kept; `//evil.example`, `/\evil.example`, `https://evil.example`, `["/a"]` and `undefined` give `/` | R7 | new |
| T10 | `web/src/views/__tests__/SignInView.spec.js` | at `/sign-in?redirect=/rooms`, a click and a successful sign-in land on `/rooms` | R5, R6 | new |
| T11 | same | `signInWithPopup` rejects `{ code: "auth/popup-closed-by-user" }`: the `auth.error.popup` text shows in `role="alert"` and the route stays `/sign-in` | R5 | new |
| T12 | same | `put` rejects with `ApiError(500)`: the `auth.error.failed` text shows, the route stays `/sign-in`, and the API message is not shown | R3 | new |
| T13 | `web/src/__tests__/App.spec.js` | signed in, the sidebar shows the user's name; a click on `sign-out` lands on `/sign-in` and the navigation disappears | R8 | new |
| T14 | `web/src/__tests__/App.spec.js` | `mountApp` signs a user in before mounting (`useAuthStore(pinia).user = {...}`); the file also mocks `@/firebase.js` and `firebase/auth` | R6, R8 | existing, changed (TEST-7: the navigation now needs a signed-in user). Assertions unchanged |
| T15 | `locales.spec.js`, `rooms`/`chores` stores, `RoomsView`, `RoomView`, `SettingsView`, `BaseState`, `ChoreRow`, `config`, `i18n` | run again unchanged; `locales.spec.js` covers the new `auth` files | all | existing |

Commands: `npm --prefix web ci` (after the dependency is added), then `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint` and `npm --prefix web run build`. Then run `npm --prefix api test`; the API is unchanged, so it is only a guard.

Checks without a test, which task-doc-updates copies into the README (TEST-8):

- **Production build (R1):** T1 proves the logic (`DEV: false` gives `null`); the literal `import.meta.env.DEV` guard keeps the call out of the build. Manual check, independent of bundle text: with `.env.local` from the example (emulator host set), run `npm --prefix web run build`, then `npm --prefix web run preview` and open `http://localhost:4173/sign-in`; press the Google button. The popup opens `https://demo-household-cleaning.firebaseapp.com/__/auth/handler…` (it fails, there is no such project), never `http://127.0.0.1:9099/emulator/auth/handler…`. `grep` in `web/dist` may still find `127.0.0.1:9099` (inlined `VITE_*` value, public), which is expected.
- **Sign-in in dev (R9):** with the emulators, `run seed`, the API and `npm --prefix web run dev` (`.env.local` from the example, `VITE_DEMO_HOUSEHOLD_ID=demo-apartment`): `/rooms` redirects to `/sign-in?redirect=/rooms`; in the emulator popup, "Add new account" with `demo-apartment-1@example.com` lands on `/rooms` with 7 room cards and the member's name in the navigation; a reload stays; sign-out lands on `/sign-in` and `/rooms` redirects again; closing the popup shows a translated error; with the API stopped, sign-in shows `auth.error.failed` and the user stays signed out.

## Placeholders and tech debt

None new. `VITE_DEMO_HOUSEHOLD_ID` stays (TD-rooms-chores-views-1, `onboarding-ui`). task-doc-updates closes TD-web-foundation-F1 and KI-auth-api-1.

## Size

- Production code: about 260 changed lines in 7 code files (`firebase.js` 30, `stores/auth.js` 55, `http.js` 10, router 40, `SignInView.vue` 60, `AppNavigation.vue` 45, `App.vue` 5), plus two translation files and `.env.example` (data and configuration, about 35 lines) and `package.json`; new runtime dependencies: `firebase`.
- Increment budget: fits (7 code files, 10 counting data and configuration, as in rooms-chores-views). The developer reports the real counts in `dev-log.md`.

## Risks

- Importing `firebase/app` and `firebase/auth` in jsdom has side effects: `firebase.js` is lazy and only `http.spec.js` runs the real `request`. If a spec still fails at import, add one default `vi.mock("@/firebase.js")` in `vitest.setup.js` (`vi.unmock` in `firebase.spec.js`) and record it in `dev-log.md`.
- The emulator popup opens a real Google page: `connectAuthEmulator` runs in `getAppAuth()`, the only entry point, before any sign-in. T1 and the manual check cover it.
- Rooms and chores data stays in the Pinia stores after sign-out: the next user's pages call `load()` again and render content only when `loaded` (a 403 shows the error state). Low; recorded in `dev-log.md` for task-doc-updates (known issue).
- A sign-out in another tab is seen only at the next navigation (the listener sets `user` to `null`, the guard redirects); the API answers 401 meanwhile. Low.

## Changes since the previous version

| Critique | Change |
| --- | --- |
| C1 | Step 1: `connectAuthEmulator` sits in a literal `if (import.meta.env.DEV)` branch; the bundle `grep` is replaced by T1 plus a `build` + `preview` check of the popup URL, and the plan says the emulator host may appear in `web/dist` |
| Suggestion 1 | Step 6: the navigation is hidden on the `sign-in` route too |
| Suggestion 2 | T7 kept, a few lines |
| Suggestion 3 | Step 2: `firstState` lives in the `defineStore` setup function |
