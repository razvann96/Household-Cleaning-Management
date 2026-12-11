---
task: household-switcher
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/56
---

# Documentation update: household-switcher

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new feature row "My households" (`GET /api/households`); profile row gains `currentHouseholdId` (PATCH, 400/403, resolved in every answer); app shell row gains the switcher; current household, join page, create, join-by-invite and digest rows follow the stored choice (KI-onboarding-ui-2 references removed); Usage step 2; manual web check 31; two curl lines in the Households API check | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `routes/` (`GET /households`, `PATCH /me` 403), `db/users.js` (`updateProfile` result, `toProfile`, `linkHouseholdInTransaction`), `validation/users.js` (`checkHouseholdId`), `digest/run.js`, household store, `AppNavigation` and new `HouseholdSwitcher.vue`; data model: User `currentHouseholdId`; main-flow paragraph "Switching households"; D83 marked refined; decisions D196–D198 | `plan.md`, `dev-log.md` |
| `docs/ROADMAP.md` | item 56 household-switcher added as done with PR 56 (`roadmap_item: new`); `deploy` renumbered 57; follow-up row removed; follow-up `household-create-more` added; `members-manage-api` must unlink both fields | `scope.md`, `pr.md`, `plan.md` (Risks) |
| `docs/TECH_DEBT.md` | unchanged: `tech-debt.md` has no items; review F1 and F2 are nits accepted without a row | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-onboarding-ui-2 closed; KI-household-switcher-1 (stale membership accepted by `PATCH /me`), -2 (two tabs), -3 (112 px phone app bar) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/household-switcher/` in the same commit.
