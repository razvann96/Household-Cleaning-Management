---
task: completion-photo
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: completion-photo, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 map to Steps 1–7 and T1–T13; R5 buffers instead of streaming, the acceptance criterion is unchanged and the plan says so |
| One logical increment; existing behavior keeps working | pass | new routes; undo touches Storage only when `photo` was set, so existing undo tests need no bucket; `toCompletionRecord` adds `photo` only when stored |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: ~190 lines in 9 code files; `storage.rules`, `firebase.json`, `package.json`, `.env.example` are configuration, as in earlier critiques (rooms-chores-views, web-foundation). `@google-cloud/storage` 8.4.0 is already in `node_modules` through `firebase-admin`: no new dependency |
| Testable: essential tests mapped to requirements, commands given | pass | one test per requirement plus two pure unit tests; commands and a manual `curl` check given |
| Concise: under about 200 lines, snippets only for critical parts | pass | 204 lines; snippets only for `getBucket`, `setCompletionPhoto` and the PUT route |
| Follows `docs/standards/` (rule IDs) | pass | DATA-1/4/5, API-9, SEC-5/9/11/12, TEST-2/4/7 cited and exist |
| Consistent with `docs/ARCHITECTURE.md` | pass | lazy client from the single app in `firestore.js`; writes through the API; path kept out of the document that `firestore.rules` expose |
| No over-engineering | pass | no multer, no signed URLs, no image processing |
| Placeholders recorded, with what removes them | pass | EXIF as `TD-completion-photo-1`, removed by `completion-photo-ui` |
| Snippets correct and secure | pass | param handlers run before `express.raw` (verified at `routes/households.js:108-140`), so 401/403/404 never read the body; body-parser errors carry `limit` (`read.js:129`) for `formatLimit`; `toIso` accepts a Date (`db/households.js:10`); `helmet` sets `nosniff` on GET |
| Risks identified | pass | bucket name, `getFiles` on the emulator, optional dependency, non-atomic Firestore/Storage order, photos of deleted chores |

## Required changes

None.

## Suggestions

- Context says `app.test.js` checks the "100 kB" text; it checks only that `error` is a string (`api/test/app.test.js:49-59`). Step 6 is still right; just don't rely on that test to guard the kB branch of `formatLimit`. T4 covers the MB branch.
- On DELETE `/photo`, map `missing: "completion"` → `Completion not found` and `missing: "photo"` → `Photo not found` explicitly, matching R7 and the GET route.
- T13 maps to R11 but tests config; label it R1 (the bucket setting) to keep the table honest.

## Decision

Approved: development can start.
