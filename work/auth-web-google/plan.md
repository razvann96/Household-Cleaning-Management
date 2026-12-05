---
task: auth-web-google
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Google sign-in in the web app

## Summary

The web app gets Firebase Authentication (`firebase` 13.4.0, Auth only). A lazy `firebase.js` starts the app and connects to the Auth emulator in development. A Pinia auth store handles the auth state, popup sign-in (then `PUT /api/me`) and sign-out. `http.js` adds the ID token to every request. A public `/sign-in` page is added, the five app pages get `requiresAuth` and an exported `beforeEach` guard, and the navigation shows the user and a sign-out button. This closes KI-auth-api-1 and TD-web-foundation-F1.

## Context

- `web/src/api/http.js`: `request(method, path, body)`, `get`, and `ApiError` (status 0 = no response). Every spec except `http.spec.js` mocks `get`, so only `http.spec.js` runs the real `request`.
- `web/src/router/index.js`: exports `routes`; the specs build their own router from it (`createMemoryHistory`). A guard registered only on the default router would therefore never run in tests, so the guard is exported.
- `web/src/App.vue` and `AppNavigation.vue`: the navigation (with `LanguageSwitcher`) shows on every page. `App.spec.js` expects four sidebar links on `/` and on the not-found page.
- API (auth-api): `PUT /api/me` (body ignored) creates or refreshes the profile and returns 201 or 200. The dev API accepts emulator tokens only for project `demo-household-cleaning` (`.firebaserc`, README `FIREBASE_PROJECT_ID`).
- Locales: `locales/<feature>/{ro,en}.json` hold one top-level key equal to the folder name, and `locales.spec.js` checks them automatically (D16).
- `README.md` (R9: signing in as a demo member, the Rooms manual check) is written by task-doc-updates, as in the earlier tasks (`AGENTS.md`, project documents). This plan lists the steps it must contain (Tests, manual).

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

### Step 1. Dependency

Run `npm --prefix web install firebase@^13.4.0`. Import only from `firebase/app` and `firebase/auth`, with no Firestore client (SEC-12).

### Step 2. `firebase.js` (R1, VUE-8)

Nothing runs at import time, so the existing specs that import `http.js` transitively start no SDK. `env` is a parameter (JS-8), which lets the tests cover the production case.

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
    const url = emulatorUrl(import.meta.env);
    if (url) connectAuthEmulator(auth, url, { disableWarnings: true });
  }
  return auth;
}
```

`connectAuthEmulator(auth, "http://127.0.0.1:9099")` follows the documented form (firebase.google.com/docs/emulator-suite/connect_auth).

### Step 3. Auth store (R2, R3, VUE-2, SEC-3)

`user` is a plain `{ uid, displayName, email }` object. It never holds the Firebase `User`, which would become a reactive proxy and could leak the token. `init()` is idempotent and returns one promise that resolves on the first auth state.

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

### Step 4. `http.js` (R4, VUE-3)

- Import `getAppAuth` from `@/firebase.js`. Never import the store, to avoid a cycle with the store's `put`.
- Inside the existing `try` around `fetch`, before the call: `const current = getAppAuth().currentUser; if (current) init.headers.Authorization = \`Bearer ${await current.getIdToken()}\`;`. A `getIdToken()` rejection then becomes `ApiError(0)`, like a network failure. The token is never stored (SEC-3) and never logged.
- Add `export const put = (path, body) => request("PUT", path, body);`.
- TD-web-foundation-F1: the comment should read "the dev proxy answers a stopped API with an error status and no JSON body".

### Step 5. Router (R6, R7, VUE-4)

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

### Step 6. Sign-in page (R3, R5, VUE-1, VUE-5, VUE-6)

- The page uses `BasePage` with the title `auth.title`, a short intro (`auth.intro`), one `v-btn` (`auth.google`, `size="large"` so it is at least 44 px high, `:loading="pending"`) and a `LanguageSwitcher`, because a signed-out user sees no navigation.
- On click: `pending = true; errorKey = null`, then `await auth.signIn()`, then `await router.replace(safeRedirect(route.query.redirect))`. On a caught error, set `errorKey = signInErrorKey(error)`. In `finally`, set `pending = false`.
- `signInErrorKey` is local to the component. It returns `"auth.error.popup"` for the codes `auth/popup-closed-by-user`, `auth/cancelled-popup-request` and `auth/popup-blocked`, and `"auth.error.failed"` for anything else (an `ApiError` from `PUT /me` included). The page shows `BaseState type="error"` (`role="alert"`) with `t(errorKey)` and never shows `error.message`.

### Step 7. Shell and navigation (R8)

- `App.vue`: `<AppNavigation v-if="auth.user" />`. The sign-in page and a signed-out not-found page have no navigation.
- `AppNavigation.vue`: `name = auth.user.displayName ?? auth.user.email`. `signOut()` calls `await auth.signOut()` and then `router.push({ name: "sign-in" })`.
  - Desktop: the drawer's `#append` shows the name (`text-truncate`), a `v-btn variant="text" data-testid="sign-out"` labelled `auth.signOut`, then the switcher.
  - Mobile: the app bar shows the name (`text-truncate`, a max width so 360 px fits) and the same sign-out button before the switcher.
  - The file stays under 200 lines (VUE-1).

### Step 8. Texts and configuration

- `auth/ro.json`, `auth/en.json` under `auth`: `title`, `intro`, `google`, `signOut`, `error.popup`, `error.failed`.
- Romanian texts: "Autentificare", "Intră cu contul Google pentru a vedea treburile casei.", "Continuă cu Google", "Ieșire", "Fereastra Google s-a închis sau a fost blocată. Încearcă din nou.", "Autentificarea nu a reușit. Încearcă din nou."
- `.env.example`: replace the stale comment. Keep `VITE_DEMO_HOUSEHOLD_ID=` (TD-rooms-chores-views-1) and add, with comments:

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

- Screens: `/sign-in` is public. The app pages need a signed-in user and otherwise redirect to `/sign-in?redirect=<path>`. The navigation shows the user name and a sign-out button.
- HTTP client: every request carries `Authorization: Bearer <ID token>` when a user is signed in. `put(path, body)` is new.
- API calls: `PUT /api/me` after each popup sign-in. The API is unchanged.
- Configuration: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_AUTH_EMULATOR_HOST` (dev only).
- New runtime dependency: `firebase` ^13.4.0 (npm latest, checked 2026-12-05). There are no data model changes.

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
| T7 | same | `getIdToken` rejects: `ApiError` with status 0 | R4 | new |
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

- **Production build (R1):** run `npm --prefix web run build`, then `grep -r "127.0.0.1:9099\|connectAuthEmulator" web/dist`. It finds nothing, because Vite replaces `import.meta.env.DEV` with `false`. If the minifier keeps the call, the test is that `emulatorUrl` returns `null`, and the developer notes it in `dev-log.md`.
- **Sign-in in dev (R9):** start `npm --prefix api run emulators`, `npm --prefix api run seed`, the API, and `npm --prefix web run dev` with `.env.local` from the example and `VITE_DEMO_HOUSEHOLD_ID=demo-apartment`.
  1. `/rooms` redirects to `/sign-in?redirect=/rooms`.
  2. Sign in with Google. In the emulator popup, choose "Add new account" and enter the e-mail `demo-apartment-1@example.com`.
  3. You land on `/rooms`, which shows 7 room cards; the navigation shows the member's name.
  4. A reload stays on `/rooms`.
  5. Sign out: you land on `/sign-in`, and `/rooms` redirects again.
  6. Close the popup: the page shows a translated error.
  7. With the API stopped, signing in shows `auth.error.failed` and you stay signed out.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| `VITE_DEMO_HOUSEHOLD_ID` stays (TD-rooms-chores-views-1, existing) | the household from the profile is out of scope | `onboarding-ui` |

There are no new placeholders. TD-web-foundation-F1 and KI-auth-api-1 are closed by task-doc-updates.

## Size

- Production code: about 260 changed lines in 7 code files:

  | File | Lines |
  | --- | --- |
  | `firebase.js` | 30 |
  | `stores/auth.js` | 55 |
  | `http.js` | 10 |
  | router | 40 |
  | `SignInView.vue` | 60 |
  | `AppNavigation.vue` | 45 |
  | `App.vue` | 5 |

- Data and configuration: two translation files and `.env.example` (about 35 lines), plus `package.json` and the lock file.
- New runtime dependencies: `firebase`.
- Increment budget: fits (7 code files, 10 counting data and configuration, as in rooms-chores-views). The developer reports the real counts in `dev-log.md`.

## Risks

- **Importing `firebase/app` and `firebase/auth` in jsdom has side effects.** `firebase.js` is lazy, and only `http.spec.js` runs the real `request`. If a spec still fails at import, add one default `vi.mock("@/firebase.js")` in `vitest.setup.js`, with `vi.unmock` in `firebase.spec.js`, and record it in `dev-log.md`.
- **The emulator popup is blocked or opens a real Google page.** `connectAuthEmulator` runs before any sign-in, because `getAppAuth()` is the only entry point. T1 and the manual check cover it.
- **Data stays in memory after sign-out.** Rooms and chores data stays in the Pinia stores. The next user's pages call `load()` again and render content only when `loaded` (a 403 shows the error state). The risk is low and is recorded in `dev-log.md` for task-doc-updates (a known issue).
- **A sign-out in another tab is not seen.** The current page stays until the next navigation, when the guard sees `user` set to `null` by the listener. The API answers 401 meanwhile. Low.
- **`PUT /me` fails after the popup.** The user signs in, then is signed out again (R3). A profile that was never created is retried on the next sign-in.

## Changes since the previous version

None (version 1).
