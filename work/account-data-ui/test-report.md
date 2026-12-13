---
task: account-data-ui
artifact: test-report
round: 1
tested_commit: 818c932
verdict: fail            # pass | fail
---

# Test report: account-data-ui, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, `seed:catalog` + `seed`; API and Vite dev server started with the `.env.example` values as process environment; Chromium through the Playwright MCP browser

## Automated tests

- Clean install (`npm ci` both parts), build: built; lint: no problems
- Test command: API 257 passed, 0 failed, 0 skipped; web 424 passed, 0 failed, 0 skipped (58 files)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`AccountDataSettings.spec.js`, `it.each` ro/en) | pass |
| T2 | yes (`accountExport.spec.js`) | pass (checks only a quoted `filename="…"`, see X1) |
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
| R1 | T1, E1, E2 | pass |
| R2 | T2, E3, E4, E5 | fail (X1) |
| R3 | T3, E6 (simulated `navigator.standalone`/`share`) | pass in the simulation; on a real iPhone home-screen app not verified |
| R4 | T4, E7 | pass |
| R5 | T5, E8 | pass |
| R6 | T6, E11 | pass |
| R7 | T7, T8, E9, E10 | pass |
| R8 | T9, T10, T11, E11, E12 | pass |
| R9 | T12, E13 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Sign in as `demo-apartment-3`, open Settings (RO) | "Datele tale" with both buttons, before System status; red delete; 44 px | "Datele tale / Descarcă datele tale / Șterge contul"; section order `…invites, account-data, system-status`; delete text `rgb(179,38,30)`; both 44 px | pass |
| E2 | Switch to EN | EN texts | "Your data / Download your data / Delete account" | pass |
| E3 | `curl -D -` `GET /api/me/export` through the dev proxy | 200, attachment name, `no-store` | 200, `content-disposition: attachment; filename=household-cleaning-export-2026-12-13.json` (**no quotes**), `cache-control: no-store`; no token → 401 | pass |
| E4 | Download in the UI | file `household-cleaning-export-2026-12-13.json`, the answer's content | that name; content equals the curl export apart from `exportedAt` and the fields the sign-in and language switch changed | pass (today) |
| E5 | Download with the answer's header rewritten to `filename=household-cleaning-export-2026-12-12.json` (unquoted, as the API sends it), then to the quoted form | the server's name `…-12-12.json` both times | unquoted → `…-2026-12-13.json` (local-date fallback); quoted → `…-2026-12-12.json` | fail (X1) |
| E6 | Settings with mocked `navigator.standalone = true`, `canShare`, `share`: Download; again with `AbortError`; again with `NotAllowedError`, then tap again | one JSON file shared, no download; cancel shows no error; `tap` → "Salvează fișierul", second tap shares | one file `…-2026-12-13.json:application/json`, 0 downloads; no error after cancel; label "Salvează fișierul", the second tap shared and the label returned to "Descarcă datele tale" | pass |
| E7 | Download with `/api/me/export` answering 500 | translated error, button enabled | "Your data could not be downloaded. The server had a problem. Try again later."; button enabled | pass |
| E8 | Open Delete account | rules text, Cancel focused, Cancel / Download / red Delete | four rule sentences ("Fost membru", cannot be undone, download first); focus on "Renunță"; the three buttons | pass |
| E9 | Confirm, close the Google popup | no DELETE; reason in the dialog; button usable again | 0 DELETE requests; "Fereastra Google s-a închis sau a fost blocată" after about 10 s (SDK delay); a second click while pending opens no second popup; retry works | pass |
| E10 | Confirm, choose another account (`demo-apartment-2`) in the popup | mismatch reason, still signed in | "Alege același cont Google cu care te-ai conectat."; still "Darius Tester" on `/settings`; 0 DELETE | pass |
| E11 | Confirm, choose the same account | one DELETE after the popup, then sign-in | `DELETE /api/me` → 204, the only API request; route `/sign-in` (no `redirect`) | pass |
| E12 | Sign-in page and server state after E11 | only the deleted notice; Auth user gone; no push DELETE | "Contul tău a fost șters."; no `session-ended`; `run token demo-apartment-3` → "does not exist"; no `/me/push…` request | pass |
| E13 | Sign in as `demo-apartment-1`, open History (RO, EN) | the deleted member's completions as "Fost membru" / "Former member" | API: 19 of 50 completions `by: {uid: null, name: null}`; UI: "Bucătărie · Fost membru · gata · 5 min", EN "Former member · done" | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| X1 | `exportFileName` matches only `filename="…"` (`web/src/accountExport.js:9`), but the API sends the name unquoted (Express `res.attachment` quotes only when needed), so the server's name is never used and the local-date fallback always applies. The name differs from the server's (UTC day) whenever the local and UTC dates differ, e.g. 00:00–02:00 in Bucharest. T2 tests only the quoted form | E5; or `exportFileName("attachment; filename=household-cleaning-export-2026-12-12.json", new Date(2026, 11, 13))` returns `…-2026-12-13.json` | minor |

## Known issues to record

| Description | Severity |
| --- | --- |
| A closed Google popup is reported about 10 s later (the Firebase SDK's closed-popup delay); meanwhile the delete button shows its spinner. The same as at sign-in | low |

## Decision

Fail: back to task-development for X1 (accept the unquoted and the quoted `filename`, and add the unquoted case to T2). The next round should also have R3 checked on a real iPhone home-screen app, if one is available, or record it as not verified.
