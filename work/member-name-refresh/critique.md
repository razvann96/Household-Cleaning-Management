---
task: member-name-refresh
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: member-name-refresh, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R4 in Step 1 and Step 2; T1 (R1, R3), T2 (R2), T3 (R4) |
| One logical increment; existing behavior keeps working | pass | new-profile branch unchanged; `householdIds.length === 0` skips `getAll`, so `me.test.js` profiles without households keep working |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 25–35 production lines in 2 files, no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | 3 new tests, one per behavior (TEST-3); commands given |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 130 lines; snippets only for the helper and the call site |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1 (collection access stays in `households.js`), DATA-5 and DATA-8 (same transaction), TEST-4 (own file and uids) |
| Consistent with `docs/ARCHITECTURE.md` | pass | join rule `name ?? email` matches `routes/invites.js:47`, `routes/households.js:184` and the Household row; `memberIds` check as in `households.js:249` |
| No over-engineering | pass | one helper, no options or layers |
| Placeholders recorded, with what removes them | pass | none needed; TD-auth-api-F1 closed by task-doc-updates |
| Snippets correct and secure | pass | reads (`tx.getAll`) before writes; `FieldPath("members", uid, "name")` keeps a uid from becoming a dotted path; `snapshot.exists` guards a deleted household; the uid is already checked by `ID_PATTERN` (`middleware/auth.js`) |
| Risks identified | fail | the read bound relies on a cap that does not exist (C1) |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Risks (second bullet); Summary of cost | The plan bounds the new reads "by the 10-household membership cap (scope)", but no such cap exists: `MAX_OWNED` (`households.js:17`, D54) limits only owned households, counted by `ownerId`; `acceptInvite` (`invites.js:179`) checks `MAX_MEMBERS` per household, not the joiner's `householdIds`. A user can join any number of households, so every sign-in reads one document per membership (plus stale entries). The scope's constraint repeats the same wrong assumption. | Replace the claim with the real bound: one `getAll` of `householdIds.length` documents, each small (members map ≤ `MAX_MEMBERS`), well within the transaction limits (10 MiB, 270 s) for realistic counts. Do not add a membership cap in this task (no requirement asks for it); record the unbounded count as a known limitation or a follow-up for task-doc-updates instead of relying on it. |

## Suggestions

- T2: note that the Auth emulator removes `displayName` with `updateUser(uid, { displayName: null })`, so the token from `idTokenFor` has no `name` claim; if it keeps one, delete the property instead.
- Step 1: a household with the uid in `memberIds` but no `members[uid]` entry would get `{ name }` without `role`; the join, leave and remove flows always write both, so no guard is needed, but the comment could say the helper relies on that.

## Decision

changes-requested: run task-planning again to correct the read bound (C1).
