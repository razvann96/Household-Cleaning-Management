---
task: digest-quiet-hours
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Quiet hours for the daily digest (API)

## Summary

`PATCH /api/me` accepts an optional `quietHours: { from, to }` ("HH:MM", may cross midnight) or `null` to clear it, following the `away` pattern. The profile returns it. `isDigestDue` gets `quietHours` and is not due while the household's local time is inside the window, so the digest waits until the window ends; the day is not claimed meanwhile. Resolves TD-daily-digest-1; the digest-run test touches fix TD-daily-digest-F1.

## Context

- `api/src/validation/users.js`: `checkDigestTime` (HH:MM pattern) and `checkAway` (rebuilt `{ from, to }`, `null` clears) are the models; `parsePatchMeBody` lists the fields and the "nothing valid" message.
- `api/src/db/users.js`: `toProfile` picks fields explicitly (API-9); `updateProfile` turns `away: null` into `FieldValue.delete()`; `listPushTargets` returns `profile` from `toProfile`, so the digest sees `quietHours` once the pick has it.
- `api/src/digest/digest.js`: `isDigestDue({ at, timezone, digestTime, lastDigestDay })` compares "HH:MM" strings from `localTime`; it holds the `TODO(TD-daily-digest-1)` marker.
- `api/src/digest/run.js`: `digestFor` calls `isDigestDue`, then claims the day before anything else, so "not due" leaves the day unclaimed.
- `api/src/db/firestore.js`: one Firebase app per process, created with the first project ID; a test with another project ID needs its own file (node:test runs each file in its own process).
- `api/test/digest-run.test.js`: the empty-project test (TD-daily-digest-F1) reads every subscription of `demo-digest-run`.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `api/src/validation/users.js` | modify | `checkQuietHours`; `quietHours` in `parsePatchMeBody` |
| 2 | `api/src/db/users.js` | modify | pick `quietHours` in `toProfile`; `quietHours: null` deletes the field |
| 3 | `api/src/digest/digest.js` | modify | `inQuietHours`; `isDigestDue` takes `quietHours`; marker removed |
| 4 | `api/src/digest/run.js` | modify | pass `profile.quietHours` |
| 5 | `api/test/me.test.js` | modify | T1, T2 |
| 6 | `api/test/digest.test.js` | modify | T3, T4 |
| 7 | `api/test/digest-run.test.js` | modify | T5; the empty-project test moves out (F1) |
| 8 | `api/test/digest-run-empty.test.js` | create | the empty-project test, with its own project ID (F1) |

## Steps

### Step 1. Validation

In `api/src/validation/users.js`, add `checkQuietHours(input)` after `checkAway`, reusing `DIGEST_TIME` through `checkDigestTime` (SEC-9: type check before the pattern, rebuilt object, API-5):

```javascript
// Quiet hours { from, to } as HH:MM, from inclusive, to exclusive; from after to crosses midnight.
// null clears them. A rebuilt object, never the input (SEC-9).
function checkQuietHours(input) {
  if (input === null) {
    return { value: null };
  }
  const error = "Give from and to as different HH:MM times, from 00:00 to 23:59";
  if (typeof input !== "object" || Array.isArray(input)) {
    return { error };
  }
  const { from, to } = input;
  const valid =
    Object.keys(input).length === 2 &&
    Object.hasOwn(input, "from") &&
    Object.hasOwn(input, "to") &&
    !checkDigestTime(from).error &&
    !checkDigestTime(to).error &&
    from !== to;
  return valid ? { value: { from, to } } : { error };
}
```

In `parsePatchMeBody`: destructure `quietHours`, add `quietHours: quietHours === undefined ? {} : checkQuietHours(quietHours)` to `collect`, update the comment ("null is an error on every field except away and quietHours") and the empty-body message to "Give timeBudget, locale, digestTime, away or quietHours".

### Step 2. Storage

In `api/src/db/users.js`:

- `const pickQuietHours = ({ from, to }) => ({ from, to });` next to `pickAway`; `toProfile` destructures `quietHours` and adds `...(quietHours && { quietHours: pickQuietHours(quietHours) })`; update its comment (optional fields).
- `updateProfile`: generalise the `null` handling to both clearable fields (DATA-6: only the given fields):

```javascript
const CLEARABLE = ["away", "quietHours"]; // module level: null deletes the stored field

const writes = Object.fromEntries(
  Object.entries(changes).map(([key, value]) => [
    key,
    value === null && CLEARABLE.includes(key) ? FieldValue.delete() : value,
  ]),
);
```

  Update the comments ("away: null or quietHours: null deletes the field"; "null is dropped by the pick in toProfile").

### Step 3. Due check

In `api/src/digest/digest.js`, add `inQuietHours(time, quietHours)` (not exported) and use it in `isDigestDue`; remove the `TODO(TD-daily-digest-1)` line:

```javascript
// "HH:MM" compares as text; from is inclusive, to exclusive, and from after to crosses midnight.
function inQuietHours(time, quietHours) {
  if (!quietHours) {
    return false;
  }
  const { from, to } = quietHours;
  return from < to ? time >= from && time < to : time >= from || time < to;
}

// Due from the digest time, held back while the local time is inside quiet hours, so the digest
// goes out when they end. A window from before the digest time past midnight skips that day (scope).
export function isDigestDue({ at, timezone, digestTime, quietHours, lastDigestDay }) {
  const day = dayKey(at, timezone);
  const time = localTime(at, timezone);
  const due =
    lastDigestDay !== day &&
    time >= (digestTime ?? DEFAULT_DIGEST_TIME) &&
    !inQuietHours(time, quietHours);
  return { due, day };
}
```

### Step 4. Run

In `api/src/digest/run.js`, `digestFor` passes `quietHours: profile.quietHours` to `isDigestDue`. Nothing else changes: "not due" already returns before `claimDigestDay`.

### Step 5. Tests

Write T1–T5 (below). For F1: move the test "runDigest on a project without push subscriptions resolves and sends nothing" unchanged in its assertions into `api/test/digest-run-empty.test.js`, with `PID = "demo-digest-run-empty"`, its own `userStore`/`householdStore`, `after(() => closeDb())` and the same fake sender; delete it and its "First in the file" comment from `digest-run.test.js`. The test is moved, not weakened (TEST-4, TEST-7).

## Interfaces and data

- `PATCH /api/me`: new optional body field `quietHours`: `{ "from": "HH:MM", "to": "HH:MM" }` or `null`. 200 with the profile; 400 `{ error: "Invalid profile", fields: { quietHours } }` for a bad shape, nothing written. Other fields and responses unchanged.
- `GET /api/me`, `PUT /api/me`, `PATCH /api/me`, `GET /api/me/export` (profile part): include `quietHours: { from, to }` when set, left out when unset.
- Firestore `users/{uid}`: optional map `quietHours { from: string, to: string }`, deleted when cleared.
- `isDigestDue` gains the optional parameter `quietHours`. No configuration, no new dependency.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `api/test/me.test.js` | PATCH `quietHours: { from: "22:00", to: "07:00" }` answers 200 and GET returns it; `quietHours: null` removes it from the response and the stored document | R5 | new |
| T2 | `api/test/me.test.js` | PATCH with `{ from: "25:00", to: "07:00" }`, `{ from: "22:00" }`, an extra key, `"22:00-07:00"`, `{ from: "22:00", to: "22:00" }` answers 400 with `fields.quietHours`, the stored document unchanged | R5a | new |
| T3 | `api/test/digest.test.js` | with quiet 22:00–09:00 and digest 08:00 (Bucharest), 08:00 and 08:59 local are not due, 09:00 is; a same-day window 12:00–14:00 does not hold an 08:00 digest | R7 | new |
| T4 | `api/test/digest.test.js` | the existing due test, unchanged, covers no `quietHours` | R7a | existing |
| T5 | `api/test/digest-run.test.js` | a member with quiet 08:00–10:00 at `NOW` (09:00 local) gets nothing and `lastDigestDay` stays unset | R7 | new |
| — | `api/test/digest-run-empty.test.js` | the empty-project test, moved (F1) | — | existing, moved |

Commands: `npm --prefix api test` and `npm --prefix api run lint` (the web part is untouched; run the full `test` and `lint` from `AGENTS.md` once before the review). Expected: all pass, lint reports nothing.

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | — | — |

Resolved: TD-daily-digest-1 (marker removed in step 3), TD-daily-digest-F1 (step 5). New known limitation for task-doc-updates (KNOWN_ISSUES): a quiet window from before the digest time past midnight skips that day's digest (scope).

## Size

- Production code: about 45 changed lines in 4 files; new runtime dependencies: none
- Increment budget: fits

## Risks

- Generalised `updateProfile` null handling: a `null` for another field would now be written as `null` exactly as before (validation never lets one through); T1 and the existing away test cover both clearable fields.
- Moving the empty-project test: a new file with a new project ID in the single-project emulator writes the known "Multiple projectIds" warning to `firestore-debug.log`; not a failure (comment as in `digest-run.test.js`).
- `quietHours` reaches the export through `getProfile`: it is the caller's own data, as intended.

## Changes since the previous version

—
