---
task: daily-digest-ui
artifact: review
round: 1
plan_version: 3
reviewed_commit: ba9d005    # HEAD when the review started
verdict: approved   # approved | changes-requested
---

# Code review: daily-digest-ui, round 1

## Reviewed

- `git diff main...ba9d005`: 16 files, +981 / -0 lines (11 under `web/`: 6 production files, 3 test files, 2 locale files; 5 task files)
- build: passes (`dist/sw.js` has `importScripts("push-sw.js")`; `dist/push-sw.js` and `dist/pwa-192x192.png` exist); test: web 260 passed, 0 failed (36 files); API not rerun (no change under `api/`, 234 passed in `dev-log.md`); lint: no problems

## Increments

| Increment | Commit | Plan step or finding | Notes |
| --- | --- | --- | --- |
| 1 | `854a5e6` | 1. Worker script and config | conforms; `targetUrl` split out (JS-4), same-origin allow-list (SEC-9); `navigate` only when the URL differs, rejection caught (C2); see F1 |
| 2 | `d5b81a6` | 2. `push.js` | conforms; `requestPermission` is the first await; failed save unsubscribes (R4); `forgetThisDevice` never rejects, timer cleared; nothing logs endpoint or keys (SEC-10); T1–T5 present |
| 3 | `0f8a72c` | 6. Locales | conforms; order change justified (no commit renders a missing key); both languages have the same keys, Romanian with diacritics |
| 4 | `fea694f` | 3. `DigestSettings.vue` | conforms; 96 lines (VUE-1); `enablePush()` is the first await of `toggle`; `busy` guard; switch shown only after the re-save; `TODO(TD-daily-digest-ui-1)` present; T6, T7 present; see F3 |
| 5 | `2c20042` | 4. `SettingsView.vue` | conforms; +4 lines, `SettingsView.spec.js` unchanged and passing |
| 6 | `d193b18` | 5. `auth.js` | conforms; `forgetThisDevice` before `firebaseSignOut` (SEC-3), T8 checks the order; see F2 |

Every plan step has an increment; the only deviation (locale order) is justified. Size: 281 production lines in 6 files, no new dependency (budget kept).

## Findings

| ID | Severity | Location | Finding | Rule | Required change |
| --- | --- | --- | --- | --- | --- |
| F1 | nit | `web/public/push-sw.js:55` | `await open.focus()` can reject in rare browser states; then `navigate` is skipped and `waitUntil` rejects (critique round 3 suggestion, not taken) | JS-7 | optional: `await open.focus().catch(() => {})` |
| F2 | nit | `web/src/stores/auth.js:54` | `signIn`'s failure path now also runs `forgetThisDevice` through `signOut`; harmless, but not stated where it happens (critique round 3 suggestion) | JS-5 | optional: a short comment next to the call |
| F3 | nit | `web/src/components/__tests__/DigestSettings.spec.js` | the switch-off path (`disablePush` success, and a rejection keeping the switch on with `removeError`) has no component test; `push.spec.js` covers the DELETE order and the 404 case, and the plan did not list it | TEST-3 | optional: one test for the rejected `disablePush` |

No blocker, major or minor findings. Checked without findings: the controlled `v-switch` returns to off after `denied` (T7); a missing registration short-circuits `getSubscription` (`?.`); `keyBytes` decodes unpadded base64url (87-character VAPID keys are valid for `atob`); sign-out is never blocked (every step caught, 3 s cap); the web app still writes only through the API (VUE-8, SEC-12).

## Previous findings

None (round 1).

## Tech debt

- Every placeholder has a `TODO(<id>)` and a row in `tech-debt.md`: yes (TD-daily-digest-ui-1)
- Accepted as debt in this review: none (F1–F3 are optional nits)

## Decision

Approved: continue with task-testing. R9 and R10 (worker) and the switch returning to off after a real tap are checked by hand on `vite preview`, as the dev log's notes for testing describe.
