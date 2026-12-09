---
task: completion-photo
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/41
---

# Documentation update: completion-photo

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Features: completion photo routes, `storage.rules`, Storage emulator on 9199, the 413 message naming the limit; requirements (Cloud Storage); configuration `FIREBASE_STORAGE_BUCKET`, `FIREBASE_STORAGE_EMULATOR_HOST`; run and test comments; manual curl checks for the photo | `scope.md`, `dev-log.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | File storage component; `app.js`, `server.js`, `config.js`, `firestore.js` (`getBucket`, optional `@google-cloud/storage`), `errors.js`, new `db/photos.js` and `validation/photos.js`, `db/households.js`, `routes/households.js`; `firebase.json`, new `storage.rules`; Completion `photo` field and the photo object in the data model; main flow paragraph; decisions D144–D148 | `plan.md`, `dev-log.md`, `scope.md` |
| `docs/ROADMAP.md` | Item 41 done with PR 41; follow-up `completion-photo-ui` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-completion-photo-1 (EXIF), TD-completion-photo-F1 (content type from Firestore), TD-completion-photo-F2 (import order) | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-completion-photo-1 (emulator processes left on Windows), -2 (photos of deleted chores stay), -3 (EXIF and F1 as user-visible limits), -4 (one unexplained test failure, as KI-pwa-install-2) | `test-report.md`, `plan.md`, `dev-log.md`, `review.md` |

## Proposed standards changes

- None

The task files move to `work/done/completion-photo/` in the same commit.
