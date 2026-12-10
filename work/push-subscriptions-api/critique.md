---
task: push-subscriptions-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: push-subscriptions-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1 T1–T3; R2 T4; R3 T5; R4 T6, T11; R5 T7, T12; R6 T8; R7 T9–T10; R8 T4, T6 + manual morgan check. Extra top-level fields (`expirationTime` from `toJSON()`) are dropped, not refused: R5 applies its strictness to `keys`, which the plan does |
| One logical increment; existing behavior keeps working | pass | new routes only; `deletePushSubscription` gains a return value, its one caller (`digest/run.js:70`) ignores it; `digest-run.test.js` uses the real store in `demo-digest-run`, so T13 covers the change |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 5 production files, ~170–190 lines (validation ~70, routes ~50, store ~40, wiring ~14); no new dependency (`node:crypto`, `URL`, `Buffer`) |
| Testable: essential tests mapped to requirements, commands given | pass | each test names its requirement; commands `npm --prefix api test` and lint given; new tests in `PID`, away from the digest project (TD-daily-digest-F1) |
| Concise: under about 200 lines, snippets only for critical parts | pass | ~190 lines; snippets only for the SSRF check, the transaction and the mount order |
| Follows `docs/standards/` (rule IDs) | pass | API-3 (201 + `Location`), API-4/API-5 (fixed messages, validate before read), API-9/SEC-10 (only `id` returned, morgan logs the hash), SEC-2 (uid from the token), SEC-9 (rebuilt value), DATA-1 (store owns the collection), DATA-5 (limit check in one transaction), TEST-4 (own user per test); all IDs exist |
| Consistent with `docs/ARCHITECTURE.md` | pass | stored shape `{ endpoint, keys }` + `createdAt` matches the data model (ID "chosen by the writer"); `listPushTargets` unchanged; `server.js` passes only the public key |
| No over-engineering | pass | no extra layers or options; `isSubscriptionId` is needed to keep `__x__`/`..` away from Firestore (500) |
| Placeholders recorded, with what removes them | pass | none needed; browser side is `daily-digest-ui` |
| Snippets correct and secure | pass | `URL.canParse` exists in Node 22.0 (`URL.parse` from 22.1); `href === endpoint` closes the `:443`, case and dot-segment forms; leading-dot suffixes stop `evilpush.apple.com`; eviction math keeps 10 (10 stored → 1 deleted + 1 added); the known-endpoint branch returns before eviction; `toSorted` is in Node 20+ |
| Risks identified | pass | canonical-form rejection, profile-less members, host changes, extra read on digest delete |

## Required changes

None.

## Suggestions

- `DELETE` with a malformed ID: give the same body as an unknown ID (`{ error: "Push subscription not found" }`), so the two 404s cannot be told apart.
- A method the push router does not handle (e.g. `GET /api/me/push-subscriptions`) falls through to the me router and runs `requireAuth` a second time before the 404. It is harmless, but a one-line comment at the mount would keep a reader from thinking the comment there is wrong.
- T11/T12: keep them as one table-driven test each; a case per bypass class is enough (one lookalike host, one port, one user-info case), not every variant.

## Decision

Approved: development can start.
