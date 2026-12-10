---
task: invites-ui
artifact: plan
version: 2               # +1 for every revision
scope_version: 1
answers_critique_round: 1   # the critique round this version answers; 0 for the first version
---

# Plan: Invite links in Settings and a join page

## Summary

Settings gains an "Invite people" section (`InviteLinks.vue`, backed by a new `invites` store): the owner lists, creates, copies, shares and revokes links; other members see a note. A new route `/join/:token` (`JoinView.vue`) previews an invite and joins through a new household store action, then opens Today of the joined household. The guard exempts the join page from the onboarding redirect with a meta flag. No API change, no new dependency.

## Context

- `web/src/router/index.js`: `authGuard` sends a loaded profile without households to onboarding unless `to.name === "onboarding"`; `SignInView` already returns to `safeRedirect(route.query.redirect)`, so R8 needs only the route.
- `web/src/stores/household.js`: `currentId` is the last of `householdIds` (D83); `create` appends. The accept action goes beside it (VUE-2). The API adds the ID with `FieldValue.arrayUnion` (`api/src/db/users.js:56`): a new ID goes to the end, an existing one stays in place, so the web store must never reorder.
- `web/src/views/OnboardingView.vue:80`: after a household change it calls `rooms.reset()` and `chores.reset()`; the join page does the same. Today and History reload on mount; `livePlan.js` watches `currentId`.
- `web/src/apiErrors.js`: no 410 (reads as `server`), 409 is the generic `conflict`; this task maps its own statuses before falling back to `failureMessage`/`reasonOf`.
- API (household-invites): create 201 `{ id, token, expiresAt }` (no `createdBy`); list `[{ id, createdBy: { uid, name }, createdAt, expiresAt }]` newest first; revoke 204 / 404; preview `{ householdName, invitedBy, expiresAt, alreadyMember }` or 404/410; accept `{ householdId }` or 404/410/409 (D129: a member gets 200 without a write). `GET /api/households/:id` returns `members` (uid → `{ name, role }`).
- `SettingsView.vue` is 263 lines (TD-member-settings-ui-F1); this task adds only an import and one `<section>` (4 lines).
- `web/src/views/__tests__/SettingsView.spec.js`: its households have no `householdIds`, and `healthOk` rejects every path but `/health`; the section must send no request without a current household (TEST-7).
- `web/src/i18n/__tests__/locales.spec.js` already checks that each feature's `ro`/`en` files have the same keys (R14).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/stores/invites.js` | create | `isOwner`, `invites`, `state`; `load`, `create`, `revoke` |
| 2 | `web/src/components/InviteLinks.vue` | create | the Settings section: note, list, create, shown link with Copy/Share, revoke dialog |
| 3 | `web/src/views/JoinView.vue` | create | preview, Join / Open Today, error messages |
| 4 | `web/src/stores/household.js` | modify | `join(token)` action |
| 5 | `web/src/router/index.js` | modify | `/join/:token` route; `meta.withoutHousehold` replaces the onboarding name check |
| 6 | `web/src/views/SettingsView.vue` | modify | mount `InviteLinks` in its own section |
| 7 | `web/src/i18n/locales/invites/ro.json`, `en.json` | create | all new text, top-level key `invites` |

## Steps

### Step 1. Router

Add `{ path: "/join/:token", name: "join", component: () => import("../views/JoinView.vue"), meta: { requiresAuth: true, withoutHousehold: true } }` before `sign-in`, and `withoutHousehold: true` on `onboarding`. In `authGuard` replace the name check (VUE-4, D51):

```javascript
// Onboarding and the join page work without a household (R9); a failed load still never redirects.
if (
  household.state === "loaded" &&
  !household.currentId &&
  !to.meta.withoutHousehold
) {
  return { name: "onboarding" };
}
```

### Step 2. Household store: `join(token)`

```javascript
// Mirrors the API's arrayUnion: a new ID is appended and becomes current (D83); an ID
// already present stays where it is (D129: no write for a member). An ApiError propagates.
async function join(token) {
  const { householdId } = await post(
    `/invites/${encodeURIComponent(token)}/accept`,
  );
  if (!householdIds.value.includes(householdId)) {
    householdIds.value = [...householdIds.value, householdId];
  }
  return householdId;
}
```

Export it with the others.

### Step 3. Invites store (`stores/invites.js`)

Setup store (VUE-2), calls only through `api/http.js` (VUE-3); imports the household and auth stores.

- State: `invites` (array), `isOwner` (bool), `state` (`idle`/`loading`/`loaded`/`error`), `errorStatus`; private `ownName`.
- `load()`: `householdId = household.currentId`; when null, `state = "idle"` and no request. Else `loading`; `GET /households/:id`; `isOwner = members?.[auth.user.uid]?.role === "owner"`, `ownName = members[uid].name`; only for the owner `GET /households/:id/invites` (a member would get 403), else `invites = []`; `loaded`. A failure: `error`, `errorStatus` as in `household.js`.
- `create()`: `POST /households/:id/invites` (no body); prepends `{ id, createdBy: { uid, name: ownName }, expiresAt }` (the 201 has no `createdBy`; no second request); returns `{ id, token, expiresAt }`. An `ApiError` propagates; the list is unchanged.
- `revoke(id)`: `del(/households/:id/invites/:inviteId)`; a 404 counts as revoked (already gone, as D97); then the invite leaves the list. Any other failure rejects and changes nothing.

### Step 4. `InviteLinks.vue`

`<h2>` "Invite people" inside the component. `onMounted(() => invites.load())`. Renders nothing below the heading while `household.currentId` is null (Settings tests, user without household).

- Loading / error: `BaseState` (error with `reasonOfStatus(invites.errorStatus)`), as the preferences section.
- Member (`!isOwner`): one `<p data-testid="invites-member-note">` (R2); no list, no button.
- Owner: `v-list` of `invites.invites`, each "Created by {name}" and "Expires {date}" (`Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" })`, browser time zone: an expiry is an instant, not a household calendar day, so D29 does not apply), and a Revoke button (`aria-label` with the date). An empty list shows a short "No active links" line.
- Create link button (`:loading`, ignores clicks while pending). On success `created = { id, url, expiresAt }` with `url = new URL(router.resolve({ name: "join", params: { token } }).href, window.location.origin).href` (respects `BASE_URL`). On failure: 409 → `invites.settings.limit`; else `failureMessage("invites.settings.createError", error)` (403, network…) (R7).
- Shown link (R3): a read-only `v-text-field` with the URL, "Valid until {date}", a note that it is shown only once (D126), Copy and Share.
  - Copy (R4): `await navigator.clipboard.writeText(url)`; success → `role="status"` "Link copied"; rejection or missing API → "Could not copy, select the link and copy it".
  - Share (R5): button only when `typeof navigator.share === "function"` (computed once in setup); `navigator.share({ title: t("invites.share.title"), text: t("invites.share.text"), url })` (a plain localized sentence; the household name is not in the Settings data); an `AbortError` (the user closed the sheet) is silent, other errors show "Could not share".
- Revoke (R6): a `v-dialog` with the confirm question, Cancel and Revoke (`:loading`). On success the dialog closes and, if `created.id` is that invite, `created` is cleared; on failure the dialog shows `failureMessage("invites.settings.revokeError", error)`.

Keep it under about 200 lines (VUE-1); 44px touch targets (`min-height="44"`), buttons wrap at 360px (VUE-6).

### Step 5. `JoinView.vue`

In `BasePage` with title "Join a household". State: `status` (`loading` / `ready` / `failed`), `preview`, `message` key, `pending`.

```javascript
// The join page's own sentences: 410 is outside apiErrors (D131), 409 comes only from accept.
const LINK_MESSAGES = new Map([
  [404, "invites.join.notFound"],
  [410, "invites.join.expired"],
  [409, "invites.join.full"],
]);
const messageOf = (error) =>
  LINK_MESSAGES.get(error?.status) ?? failureMessage("invites.join.error", error);
```

- `onMounted`: `get(/invites/${encodeURIComponent(route.params.token)})` → `ready`; failure → `failed` with `messageOf` (R13). A link-specific key renders alone with no action buttons except "Go to Today" when the user has a household; a generic failure renders through `BaseState` error with its reason and a Retry.
- `ready` (R10): household name (`h2`), "Invited by {name}", "Valid until {date}" (formatted as in step 4).
  - `alreadyMember` false: Join button (R11). `alreadyMember` true: "You are already a member" and an "Open Today" button, no Join (R12).
  - Join runs `enter()`: ignore while pending; `await household.join(token)`; `rooms.reset()`; `chores.reset()`; `router.push({ name: "today" })`. A failure shows `messageOf(error)` under the button; Join stays for a generic failure, hidden for 404/410/409.
  - "Open Today" only runs `router.push({ name: "today" })`: no POST, no reset. An existing member sees their current household, which may differ from the invited one; switching households is `household-switcher`.

### Step 6. Settings and locales

- `SettingsView.vue`: import `InviteLinks`; add `<section class="mb-6" data-testid="invites"><InviteLinks /></section>` after the notifications section.
- `invites/{ro,en}.json`: `invites.settings.{title, memberNote, empty, createdBy, expires, create, limit, createError, shownOnce, validUntil, copy, copied, copyError, share, shareError, revoke, revokeLabel, confirmTitle, confirmText, cancel, revokeError}`, `invites.share.{title, text}`, `invites.join.{title, invitedBy, validUntil, join, alreadyMember, openToday, goToday, notFound, expired, full, error, retry}`. Romanian first (VUE-5), the same keys in both.

## Interfaces and data

UI only.

| Screen | Action | Result |
| --- | --- | --- |
| Settings › Invite people (owner) | Create link | URL shown once, list gains the row; 409 → cap message |
| Settings › Invite people (owner) | Copy / Share / Revoke (confirm) | clipboard + confirmation / share sheet / row removed |
| Settings › Invite people (member) | — | note only |
| `/join/:token` (`requiresAuth`, `withoutHousehold`) | Join / Open Today | Join: `POST /api/invites/:token/accept`, joined household current, Today; Open Today: Today, no request |

Store APIs: `useInvitesStore()` → `{ invites, isOwner, state, errorStatus, load, create, revoke }`; `useHouseholdStore().join(token)` → `householdId`. Route meta `withoutHousehold`. No data model change, no configuration, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/router/__tests__/guard.spec.js` | signed out on `/join/abc` → `/sign-in?redirect=/join/abc` | R8 | new |
| T2 | same | loaded profile without households on `/join/abc` stays there | R9 | new |
| T3 | `web/src/stores/__tests__/invites.spec.js` | owner: two GETs, `invites` as answered; member: only the household GET, `isOwner` false; no current household: no request | R1, R2 | new |
| T4 | same | `create` prepends the row with the own name; a 409 rejects and leaves the list | R3, R7 | new |
| T5 | same | `revoke` removes the row; a 404 also removes it | R6 | new |
| T6 | `web/src/stores/__tests__/household.spec.js` | `join` posts to `/invites/<token>/accept` and a new answered ID becomes `currentId`; an ID already in `householdIds` stays in place (order unchanged) | R11 | new |
| T7 | `web/src/components/__tests__/InviteLinks.spec.js` | owner with 2 links: both rows with creator and expiry, newest first; member: the note and no Create button | R1, R2, R14 | new |
| T8 | same | Create shows `<origin>/join/<token>`; Copy calls a stubbed `navigator.clipboard.writeText` with it and shows "Link copied"; Share hidden without `navigator.share`, with a stub it is called with the URL | R3, R4, R5 | new |
| T9 | same | Create answered 409 shows the cap message, the list unchanged | R7 | new |
| T10 | same | Revoke, then confirm: `del` called, the row gone | R6 | new |
| T11 | `web/src/views/__tests__/JoinView.spec.js` | preview shows name, inviter, expiry and Join; Join → route `today`, `household.currentId` is the joined ID, rooms/chores reset | R10, R11 | new |
| T12 | same | `alreadyMember: true`: no Join; "Open Today" goes to route `today` without a POST | R12 | new |
| T13 | same | preview 410 → expired text, 404 → not-found text, no Join (one `it.each`) | R13 | new |
| T14 | same | accept answered 409 → "full" text | R13 | new |
| T15 | `web/src/i18n/__tests__/locales.spec.js` | the `invites` feature has the same keys in `ro` and `en` | R14 | existing |
| — | `SettingsView.spec.js`, `guard.spec.js`, `household.spec.js` and the rest | unchanged, still pass | — | existing |

Tests mock `@/api/http.js` as the existing specs do (TEST-5); `navigator.clipboard` and `navigator.share` are stubbed with `vi.stubGlobal`/`Object.defineProperty` and restored. Names describe behaviour (TEST-6).

Commands: `npm --prefix api test && npm --prefix web run test:unit -- --run`, `npm --prefix api run lint && npm --prefix web run lint` (nothing reported), `npm --prefix web run build` (succeeds). Manual check with the emulators (task-testing): owner creates a link, Copy pastes the URL; a second Google account, signed out, opens it, signs in, lands on the join page (not onboarding), joins and sees Today of that household; the owner revokes, the link then shows "not found"; with 10 links the cap message shows.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

`SettingsView.vue` grows by 4 lines (TD-member-settings-ui-F1 stays open; the section lives in its own component).

## Size

- Production code: about 320 changed lines in 7 files (store 60, `InviteLinks.vue` 165, `JoinView.vue` 95, household 12, router 8, Settings 4), plus about 45 lines of translations per language; new runtime dependencies: none
- Increment budget: fits "about 300" at its upper edge; no split (the two halves are not useful alone: links without a join page lead nowhere)

## Risks

- Accept also answers 409 when the user has no profile ("profile" conflict), shown as "household is full": sign-in always sends `PUT /me` and the guard loads the profile first, so it is practically unreachable.
- `InviteLinks.vue` near 200 lines: if it passes about 165 lines during development, move the shown-link block (URL, Copy, Share) to `NewInviteLink.vue` at once, not after review.
- An existing member who opens a link of a household that is not their current one lands on Today of the current one: accepted (no reorder, C1); `household-switcher` adds the choice.
- Clipboard needs a secure context: localhost and HTTPS qualify; a failure shows the manual-copy message.
- The token is in the page URL: it is meant to be shared, the API log redacts it (D130); the web app never stores it.

## Changes since the previous version

- C1: `join` appends the ID only when absent and never reorders, as the API's `arrayUnion` (step 2); "Open Today" for `alreadyMember` only navigates, with no POST and no reset (step 5); T6 adds the "already present stays in place" case, T12 checks no POST; a risk records that a member sees their current household.
- Suggestions: early split of `InviteLinks.vue` at about 165 lines (risks); the retry keys are per feature in this codebase (`history`, `onboarding`, `today`), so `invites.join.retry` stays.
