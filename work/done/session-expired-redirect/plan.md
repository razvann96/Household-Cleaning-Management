---
task: session-expired-redirect
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Go to sign-in when the session ends

## Summary

The auth store learns to tell a session that ended by itself (the Firebase listener reports "signed out" while a user is set and no Sign out is running, or an API 401) from a sign-out with the button, and keeps that in a `sessionEnded` flag. A new `web/src/sessionExit.js`, registered by `App.vue` like `householdExit.js`, turns a 401 into `auth.endSession()` and, when the flag is set, replaces the protected page with `/sign-in?redirect=<fullPath>`. SignInView shows a neutral notice while the flag is set. Closes KI-auth-web-google-4.

## Context

- `web/src/stores/auth.js`: `init()` registers `onAuthStateChanged` once; `signOut()` runs `forgetThisDevice()` then Firebase `signOut`, then `user = null`; `signIn()` calls `signOut()` when `PUT /me` fails.
- `web/src/api/http.js`: `onApiError(listener)` calls `listener(error, path)` for every error answer, before the caller gets it; no store or router imports (VUE-3).
- `web/src/householdExit.js`: the pattern to follow (`watchRemoval(router)` returns the unsubscribe; App.vue calls it and stops it in `onUnmounted`).
- `web/src/App.vue`: a sync watch on `auth.user?.uid` already runs `household.forget()` and the default theme on any sign-out; unchanged.
- `web/src/components/AppNavigation.vue`: the Sign out button calls `auth.signOut()`, then `router.push({ name: "sign-in" })` (no redirect).
- `web/src/router/index.js`: `authGuard` lets a signed-out user reach `sign-in`; `SignInView` already lands on `safeRedirect(route.query.redirect)` (R7, no change).
- `web/src/components/BaseState.vue`: types `loading | empty | error` only, so the notice uses a Vuetify `v-alert` (info).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/auth.js` | modify | `sessionEnded` flag, `leaving` guard in `signOut()`, listener sets the flag, new `endSession()` |
| 2 | `web/src/sessionExit.js` | create | `watchSession(router)` (exported) and a private `toSignIn(router)`: the 401 listener and the navigation on `sessionEnded` |
| 3 | `web/src/App.vue` | modify | register `watchSession(router)`, stop it in `onUnmounted` |
| 4 | `web/src/views/SignInView.vue` | modify | info notice while `auth.sessionEnded` |
| 5 | `web/src/i18n/locales/auth/ro.json`, `en.json` | modify | `auth.sessionEnded` text |

## Steps

### Step 1. Auth store: tell an ended session from a sign-out

In `auth.js`:

- Add `const sessionEnded = ref(false)` (exported) and a plain `let leaving = false` (not state).
- Listener: a user to `null` without `leaving` is an ended session (R1); the flag is set **before** `user`, so watchers of `user` already see it. A signed-in user clears it (R6: a later button sign-out shows no notice).
- `signOut()`: `leaving = true` at the start, `false` in `finally`. Both listener orders are covered: during the await `leaving` is set; after it, `user` is already `null`. `signIn()`'s failure path goes through `signOut()`, so it never sets the flag (R5).
- `endSession()` is a no-op while `signOut()` runs (`if (leaving) return;`): the button's `forgetThisDevice()` DELETE can answer 401 with a rejected token, and that 401 must not set the flag or navigate (R6, R4; critique C1).
- `endSession()` (R2, R3): no `forgetThisDevice` (the token is rejected, so the DELETE would fail too, scope Out of scope). `user` becomes `null` synchronously, so a second 401 sees no user (R4) and the listener's later `null` changes nothing.

```js
onAuthStateChanged(getAppAuth(), (firebaseUser) => {
  if (!firebaseUser && user.value && !leaving) {
    sessionEnded.value = true; // another tab, or Firebase ended it (R1)
  }
  if (firebaseUser) {
    sessionEnded.value = false;
  }
  user.value = firebaseUser ? pickUser(firebaseUser) : null;
  ready.value = true;
  resolve();
});

// The API rejected the token: local sign-out only (R2, R3). Never rejects.
async function endSession() {
  if (leaving) {
    return; // a 401 from signOut()'s own DELETE: the button path navigates (R6)
  }
  sessionEnded.value = true;
  user.value = null; // at once: concurrent 401s see no user (R4)
  try {
    await firebaseSignOut(getAppAuth());
  } catch {
    // the store is signed out; the next sign-in replaces the Firebase user
  }
}
```

Return `sessionEnded` and `endSession` from the store.

### Step 2. `web/src/sessionExit.js`

One export, `watchSession`, and a module-private `toSignIn`, each with a short comment naming the requirements.

```js
// The protected page the session ended on comes back after sign-in (R1, R2, R7).
function toSignIn(router) {
  const { meta, fullPath } = router.currentRoute.value;
  if (!meta.requiresAuth) {
    return Promise.resolve(); // sign-in, not-found, or before the first navigation
  }
  return router.replace({ name: "sign-in", query: { redirect: fullPath } });
}

// A 401 while signed in, outside sign-in (whose PUT /me keeps its own error, R5), ends the
// session; an ended session leaves the page. Returns the stop function.
export function watchSession(router) {
  const auth = useAuthStore();
  const stopApi = onApiError((error) => {
    if (error.status === 401 && auth.user && router.currentRoute.value.name !== "sign-in") {
      auth.endSession(); // never rejects
    }
  });
  const stopWatch = watch(
    () => auth.user,
    (current) => { if (!current && auth.sessionEnded) toSignIn(router).catch(() => {}); },
  );
  return () => { stopApi(); stopWatch(); };
}
```

The button path does not navigate here: `sessionEnded` stays `false` (even if `forgetThisDevice`'s DELETE answers 401, `endSession()` returns early), and AppNavigation keeps its own `push` (no double navigation).

### Step 3. App.vue

Import `watchSession` from `@/sessionExit.js`; next to `watchRemoval`: `const stopSessionWatch = watchSession(router); onUnmounted(stopSessionWatch);` with a one-line comment (session-expired-redirect). The existing uid watch stays as it is.

### Step 4. SignInView notice (R6)

Above the intro: `<v-alert v-if="auth.sessionEnded" type="info" variant="tonal" class="mb-4" data-testid="session-ended">{{ t("auth.sessionEnded") }}</v-alert>`. The flag is cleared by the listener when the user signs in, so no clear call in the view.

### Step 5. Messages

`auth.sessionEnded`: RO "Ai fost deconectat. Conectează-te din nou.", EN "You were signed out. Please sign in again." (VUE-5).

## Interfaces and data

- Auth store: new state `sessionEnded: boolean`, new action `endSession(): Promise<void>` (never rejects).
- `sessionExit.js`: `watchSession(router): () => void`.
- UI: `/sign-in?redirect=<path>` with an info alert after an automatic sign-out.
- No API, data model, configuration or dependency change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/stores/__tests__/auth.spec.js` | listener reports `null` after a user, no `signOut()` running: `sessionEnded` true, `user` null; a following user report clears it | R1, R6 | new |
| T2 | `web/src/stores/__tests__/auth.spec.js` | `signOut()` whose Firebase mock calls the listener with `null` during the await: `sessionEnded` stays false | R6 | new |
| T3 | `web/src/stores/__tests__/auth.spec.js` | `endSession()`: Firebase `signOut` called, `forgetThisDevice` not called, `user` null, `sessionEnded` true | R2, R3 | new |
| T3b | `web/src/stores/__tests__/auth.spec.js` | `signOut()` whose `forgetThisDevice` mock calls `endSession()` (a 401 from its DELETE): `sessionEnded` stays false, Firebase `signOut` called once | R4, R6 | new |
| T4 | `web/src/__tests__/sessionExit.spec.js` | real routes and guard (as `householdExit.spec.js`) on `/history`; three 401s through the `onApiError` listener: `signOut` once, `router.replace` once, route `/sign-in?redirect=/history` | R2, R4 | new |
| T5 | `web/src/__tests__/sessionExit.spec.js` | on `/rooms/r1`, the stored auth listener reports `null`: route `/sign-in?redirect=/rooms/r1` | R1 | new |
| T6 | `web/src/__tests__/sessionExit.spec.js` | on `/sign-in` (signed in, as during `signIn()`), a 401 for `/me`: no `signOut`, no navigation; a 401 with no user: same | R5 | new |
| T7 | `web/src/views/__tests__/SignInView.spec.js` | notice shown when `sessionEnded` is true, absent otherwise | R6 | new |
| T8 | `web/src/__tests__/App.spec.js` | the existing Sign out test also asserts the route is `/sign-in` with no `redirect` and no `session-ended` alert | R6 | existing, extended |
| — | `SignInView.spec.js` "lands on the asked-for page…" | redirect after sign-in | R7 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build` (the API is untouched, so its suite need not run again). Manual check for task-testing (TEST-8): two tabs on `/rooms`, Sign out in one, the other shows sign-in with the notice and returns to `/rooms` after signing in.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none; the push device left registered after a 401 is a known issue (scope Constraints), recorded by task-doc-updates | — | — |

## Size

- Production code: about 78 changed lines in 6 files (auth.js ~28, sessionExit.js ~30, App.vue ~4, SignInView.vue ~8, two locale files ~2); new runtime dependencies: none
- Increment budget: fits

## Risks

- A 401 during the first navigation (guard's `GET /me`): `currentRoute` is still the start location, so `toSignIn` does nothing and the target page renders signed out; its next navigation runs the guard. Rare (a token rejected at load); accepted and noted for KNOWN_ISSUES if seen in testing.
- Firebase calls the listener before `signOut()` resolves, or after: `leaving` plus the `user` check cover both orders (T2 covers the first, the existing `signOut` test the second). A 401 inside `signOut()` is absorbed by the same guard (T3b).
- A page that catches its 401 shows an error for a moment before the replace: the listener runs before the caller gets the error, and the replace starts in the same tick, so the page unmounts at once.

## Changes since the previous version

| Critique item | Change |
| --- | --- |
| C1 | `endSession()` returns early while `signOut()` runs (`leaving`), so a 401 from `forgetThisDevice()`'s DELETE neither sets `sessionEnded` nor navigates (Step 1 bullet and snippet, Step 2 note); new test T3b |
| Suggestion: private `toSignIn` | `toSignIn` is no longer exported (Files, Step 2, Interfaces) |
| Suggestion: T6 | kept as one test with two assertions |
