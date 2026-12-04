---
task: chore-catalog-api
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: chore-catalog-api, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R8 map to Steps 1–6 and T1–T8. Counted: 9 room types, 15 appliances (the brief's "rufe sau vase" split in two), 10 actions, 54 chores (32 room, 22 appliance), 3 templates; every room type and appliance has a chore; no chore IDs collide. R3 is tested through `store.write`; the `seed:catalog` command itself only through the manual check (acceptable: `seed.js` is a thin edge) |
| One logical increment; existing behavior keeps working | pass | new router after the health router, new collections; `createApp` gets no new option; existing tests untouched (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: 140–160 lines of JavaScript in 6 production files, plus 3 data files (outside the budget by the user's decision in `scope.md`); 0 dependencies |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement, plus 404 and 500 error cases; commands and a manual check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 209 lines; the chore table is the library's content (product data), not implementation |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1/2/3, API-1/3/4, SEC-9, JS-8, TEST-2/4/5/6 cited and applied |
| Consistent with `docs/ARCHITECTURE.md` | pass | lazy `getDb` per method keeps D20; 500 through `errorHandler` keeps D9; texts in per-feature locale files (D13, D16) |
| No over-engineering | pass | no options or layers beyond the requirements; `select("roomTypes")` and the denormalized tree are what R5 and R6 ask for |
| Placeholders recorded, with what removes them | pass | none needed; TD-api-foundation-F1 rightly stays open (no thrown 4xx) |
| Snippets correct and secure | pass | `getDb` inside async methods rejects instead of throwing (T8's 500 works); the allow-list runs before `doc()`, and Express 5 decodes `%2F` in params; `^[a-z0-9]+(-[a-z0-9]+)*$` has no backtracking risk; `ecmaVersion: "latest"` in `api/eslint.config.js` accepts `with { type: "json" }` |
| Risks identified | pass | i18n syntax, batch limit, seeding a real project |

## Required changes

None.

## Suggestions

- T3: build the locale paths with `new URL("../../web/src/i18n/locales/catalog/ro.json", import.meta.url)` (or a JSON import). `npm --prefix api test` runs with `api/` as working directory, so a cwd-relative `../../web` points outside the repository.
- T7: `Bad%2Fid` is rejected by its capital letter alone. An all-lowercase ID such as `studio%2Fx` exercises the slash case the SEC-9 comment describes.
- SEC-9 also names lengths: a length cap on `templateId` (for example 64 characters) turns an overlong ID into a 404 instead of a probable Firestore error and 500.
- Template summaries come back in ID order (apartment, house, studio); `onboarding-ui` will probably want size order. A note in `dev-log.md` is enough for now.
- The second emulator project (`demo-catalog-empty`) logs a "Multiple projectIds" warning in single-project mode; it is allowed by TEST-4, but worth a line in `dev-log.md` so nobody mistakes it for a failure.

## Decision

approved: development can start.
