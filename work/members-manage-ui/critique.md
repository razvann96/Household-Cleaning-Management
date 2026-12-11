---
task: members-manage-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: members-manage-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R7, R9 by steps 1–6 and T1–T13. R8 split off to `removed-member-redirect`, the fallback the scope names (Impact, Follow-ups). R5 uses the scope's "else" form: the heir is named with exactly one other member, else "the member in the household longest". That matches `removeMember` (`memberIds.find`, `arrayUnion` in join order, `arrayRemove` keeps order). |
| One logical increment; existing behavior keeps working | pass | Only additions. `household.js` gets one action that leaves `state`, `loadedFor` and the App gate alone, and does not import rooms or chores (its header rule). `HouseholdSwitcher` is not changed. |
| Within the increment budget (files, lines, dependencies) | pass | My estimate: 6 code files plus 2 locale files, about 290–320 lines (store ~70, `dropHousehold` ~18, exit ~15, section ~100 with style, dialog ~90, Settings 3). This is at the upper edge, like invites-ui. No new dependency. |
| Testable: essential tests mapped to requirements, commands given | pass | Each requirement has one success test and the R7 failure cases. The commands and the manual check (two users, 360 px, ro/en) are given. |
| Concise: under about 200 lines, snippets only for critical parts | pass | 191 lines. Snippets only for the path encoding, `transfer`, `dropHousehold`, `exitHousehold` and the heir text. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1 (each component under 200 lines), VUE-2 (the store is shared by the section and the dialog), VUE-3 (`del`/`patch` from `http.js`), VUE-5 (`members` namespace, the glob in `i18n/index.js` picks it up), VUE-6 (wrapping row, 44 px), JS-8 (`toMemberList` pure), SEC-9 (encoded uid), TEST-3. |
| Consistent with `docs/ARCHITECTURE.md` | pass | The API contract was checked in the code. `DELETE …/members/:uid` answers 204/403/404/409. `PATCH { ownerId }` alone is valid (`parsePatchBody`) and answers with `members` and the swapped roles. `toHousehold` hides `memberIds`. The unlink deletes `currentHouseholdId` when it was current, so `currentId` falls back to the newest household, as D196 says. |
| No over-engineering | pass | A single dialog serves all three actions. `householdExit.js` has one caller now, but `removed-member-redirect` reuses it, and the household store must not import rooms or chores. |
| Placeholders recorded, with what removes them | pass | TD-members-manage-ui-1, with a `TODO` in `householdExit.js` and `removed-member-redirect` as its removal. |
| Snippets correct and secure | pass | `transfer`: `invites.load` and `loadHouseholds` never reject, so a failure there cannot mark a successful transfer as failed. `dropHousehold` never rejects. Leave runs `exitHousehold` outside the `catch`, which is correct after a 204. The heir text matches the API's `find`. |
| Risks identified | pass | Covered: a failed `GET /me` after Leave, late responses, a 404/403 race, invites kept after a transfer. |

## Required changes

None.

## Suggestions

- T7: an owner cannot get 409 when removing another member, because two members always remain. Test a 404 (the member already left) or a network failure instead.
- The removed member's own Leave answering 404 (they were removed meanwhile) shows an error and leaves them on a household they no longer belong to. That is acceptable until `removed-member-redirect` lands. Mention it in the TD row, so the follow-up handles both cases.
- Settings now reads `GET /households/:id` twice, once from `InviteLinks` and once from `MembersSettings`. This is fine for now; do not add a shared cache in this task.

## Decision

Approved: development can start.
