---
task: account-data-ui
artifact: test-report
round: 2
tested_commit: ab65685
verdict: pass            # pass | fail
---

# Test report: account-data-ui, round 2

## Environment

- Node 24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, `seed:catalog` + `seed`; API and Vite dev server with the `.env.example` values as process environment; Chromium through the Playwright MCP browser
- Code since round 1: only `1be7361` (`web/src/accountExport.js`, `exportFileName`, and its test). The other code is unchanged, so round 1's checks of it (E1–E13) still hold; this round re-ran the suite and the download checks

## Automated tests

- Clean install (`npm ci` both parts), build: built; lint: no problems
- Test command: API 257 passed, 0 failed, 0 skipped; web 424 passed, 0 failed, 0 skipped (58 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`AccountDataSettings.spec.js`) | pass |
| T2 | yes (`accountExport.spec.js`; now also the unquoted `filename=`) | pass |
| T3 | yes (`accountExport.spec.js`) | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes (`auth.spec.js`) | pass |
| T7 | yes (`auth.spec.js`) | pass |
| T8 | yes | pass |
| T9 | yes (`auth.spec.js`) | pass |
| T10 | yes | pass |
| T11 | yes (`SignInView.spec.js`) | pass |
| T12 | yes (`HistoryRow.spec.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, round 1 E1, E2 | pass |
| R2 | T2, E3, E4, E5, E14 | pass (X1 fixed) |
| R3 | T3, round 1 E6 (simulated `navigator.standalone`/`share`) | pass in the simulation; a real iPhone home-screen app is not verified: it is blocked by KI-pwa-install-1 (no sign-in there) and needs HTTPS (deploy). The user accepted the simulation for this task (2026-12-13) |
| R4 | T4, round 1 E7 | pass |
| R5 | T5, round 1 E8 | pass |
| R6 | T6, round 1 E11 | pass |
| R7 | T7, T8, round 1 E9, E10 | pass |
| R8 | T9, T10, T11, round 1 E11, E12 | pass |
| R9 | T12, round 1 E13 | pass |

## Exploratory checks

E1, E2 and E6–E13 are from round 1 (code unchanged); see that report in the history of this file.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E3 | `curl -D -` `GET /api/me/export` through the dev proxy, with and without a token | 200, attachment name, `no-store`; without a token 401 | 200, `content-disposition: attachment; filename=household-cleaning-export-2026-12-13.json` (unquoted), `cache-control: no-store`; no token → 401 | pass |
| E4 | Settings (RO) → "Descarcă datele tale" | file under the server's name, with the answer's content | `household-cleaning-export-2026-12-13.json`, 40 324 bytes, valid JSON | pass |
| E5 | Download with the answer's header rewritten to `filename=household-cleaning-export-2026-12-12.json` (unquoted), then `filename="…-2026-12-11.json"` (quoted) | the server's name both times | `…-2026-12-12.json`, then `…-2026-12-11.json` | pass |
| E14 | Download with the header rewritten to `attachment` (no file name) | local-date fallback | `household-cleaning-export-2026-12-13.json` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A closed Google popup is reported about 10 s later (the Firebase SDK's closed-popup delay); meanwhile the delete button shows its spinner. The same as at sign-in (round 1) | low |
| R3 (the share sheet in an iPhone home-screen app) is checked only with a simulated `navigator.share`; a real device check needs the deploy and `pwa-standalone-sign-in` (KI-pwa-install-1) | low |

## Decision

Pass: continue with task-gitops.
