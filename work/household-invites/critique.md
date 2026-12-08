---
task: household-invites
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: household-invites, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R13 map to steps and to T1–T12; SEC-10 to T13 |
| One logical increment; existing behavior keeps working | pass | new routes and a new collection; the existing routers only gain an option with a default |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 250–290 lines in 6 production files; no dependency (`node:crypto`) |
| Testable: essential tests mapped to requirements, commands given | pass | one or two tests per requirement; 403 and 409 tests check that nothing was written |
| Concise: under about 200 lines, snippets only for critical parts | pass | 186 lines; snippets only for the token helpers and the accept transaction |
| Follows `docs/standards/` (rule IDs) | fail | SEC-10: the log redaction misses URLs that Express still routes (C1) |
| Consistent with `docs/ARCHITECTURE.md` | pass | D44 order, D54 name and profile rule, D58 `requireRole`, D122 rules unchanged |
| No over-engineering | pass | the read-only transaction in `previewInvite` is optional (suggestion) |
| Placeholders recorded, with what removes them | pass | none needed; expired documents are named as accepted |
| Snippets correct and secure | fail | C1; the rest checked: `randomBytes(32).toString("base64url")` gives 43 characters; reads before writes in the accept transaction; `tx.update(ref, FieldPath, value, "memberIds", arrayUnion)` is a valid field/value form; R10 check before the profile and cap checks |
| Risks identified | pass | membership shape, index shapes, log format, read-only transaction |

Verified against the code: `requireMember` and the param-handler order (`routes/households.js:79`, `:98`), `requireRole("owner")` on `PATCH /:householdId`, `readProfileInTransaction` and `linkHouseholdInTransaction` (`db/users.js:28`, `:33`), `FieldPath` already imported and `MAX_OWNED` (`db/households.js:1`, `:16`), `memberIds` kept private by `toHousehold` (`:27`), `DAY_MS` (`dates.js:23`), `morgan("dev")` and the store and `now` seams (`app.js:19–34`), `households-write.test.js` and `app.test.js` exist.

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 1 (`redactInviteUrl`), Tests T13 | Express routes case-insensitively by default (`app.use` mount and `Router` both have `caseSensitive: false`), so `GET /API/Invites/<token>` reaches the invites router, while the regex `^\/api\/invites\/…` does not match it and morgan logs the token (SEC-10). | Make the match case-insensitive (`/^\/api\/invites\/[^/?#]+/i`) and add that case to T13 (for example `/API/Invites/abc/accept` → `/API/Invites/:token/accept`). |

## Suggestions

- `previewInvite`: two plain reads are enough (the preview needs no consistency, as the risk's fallback says); dropping the read-only transaction removes the emulator risk entirely.
- The 409 `profile` message lives in the private `CONFLICTS` of `routes/households.js`; export it, or one shared constant, instead of copying the string into `routes/invites.js`.
- Context cites D116 for "the emulator does not enforce indexes"; D116 is about history filters and their composite indexes. Cite the right source or drop the ID.
- `createInvite` and `listInvites` compare `expiresAt` (a Timestamp) with `now` (a Date): compare with `toMillis()` / `getTime()`, as the accept snippet does.

## Decision

changes-requested: run task-planning again for C1; the rest of the plan can stay as it is.
