---
task: web-layout-shell
artifact: test-report
round: 1
tested_commit: 571783c
verdict: pass            # pass | fail
---

# Test report: web-layout-shell, round 1

## Environment

- Node.js v24.15.0, npm 11.12.1, Vite 8.4.1, Vitest 4.1.12, Java (Temurin JDK 21.0.13) for the API emulators; Windows 11; Chromium through Playwright; Firestore and Auth emulators for the API suite, the real API (`npm --prefix api start`, no Firestore project needed for `/api/health`) for the exploratory checks.
- Preconditions: `review.md` is `approved` (reviewed commit `893fbfa`); `git diff 893fbfa HEAD -- . ':!work'` is empty.

## Automated tests

- Clean install (`npm --prefix web ci`, `npm --prefix api ci`) and the commands of `AGENTS.md`: web 26 passed, 0 failed, 0 skipped (6 files); API 31 passed, 0 failed, 0 skipped (inside the emulators). Build succeeds. Lint (web and API) reports nothing. `npm --prefix web audit --omit=dev`: 0 vulnerabilities.

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`App.spec.js`) | pass |
| T2 | yes (`App.spec.js`) | pass |
| T3 | yes (`App.spec.js`) | pass |
| T4 | yes (`App.spec.js`) | pass |
| T5 | yes (`App.spec.js`) | pass |
| T6 | yes (`App.spec.js`) | pass |
| T7 | yes (`App.spec.js`) | pass |
| T8 | yes (`BaseState.spec.js`) | pass |
| T9 | yes (`SettingsView.spec.js`) | pass |
| T10 | yes (`locales.spec.js`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, build, E1 | pass |
| R2 | T2, E1, E3 | pass |
| R3 | T3, E2, E3 | pass |
| R4 | T4, E1, E2 | pass |
| R5 | T5, E4 | pass |
| R6 | T6, E5 | pass |
| R7 | T7, E4, E5 | pass |
| R8 | T8 | pass |
| R9 | T9, E4, E6 | pass |
| R10 | T7, T10, E4, E5 | pass |

## Exploratory checks

Dev servers: web on 5173, API on 3000; browser at the stated widths; temporary data only (the language choice in the browser's `localStorage`).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Open `/rooms` at 1280px | `.v-application`, a `<main>`, sidebar with four links (icon, label), no bottom bar, only Rooms has `aria-current="page"` and is bold, `<h1>` "Camere", no horizontal scroll | as expected; link weight 700 against 500; `nav` has `aria-label` "Navigare principală"; switcher in the sidebar | pass |
| E2 | Open `/rooms` at 360px | bottom bar with four links, at least 44px, no sidebar, no horizontal scroll, switcher reachable | bottom links 90 x 64px, sidebar absent, top bar "Household Cleaning" with RO/EN buttons 44 x 44px, current link bold, no horizontal scroll | pass |
| E3 | Width 959px, then 960px | 959: bottom bar; 960: sidebar | 959: bottom bar only; 960: sidebar only | pass |
| E4 | At 1280px choose EN on `/settings`, then click the four links | labels, titles and status text in English; `<html lang>` "en"; choice saved; no raw key | "Settings", "Today", "Rooms", "History"; "API is working", "Up for 29 s"; `lang` "en"; `localStorage` "en"; each page shows its title and "This page will be available soon." | pass |
| E5 | Open `/nope/deeper` (EN), click the link, choose RO | not-found text and a link to `/` inside the shell; the link leads to Today; RO changes labels | "Page not found / This address does not exist in the app. / Back to Today", link `href="/"`, sidebar present; the link opens Today; RO gives "Azi\|Camere\|Istoric\|Setări", `lang` "ro" | pass |
| E6 | `/settings` with the API stopped (the proxy answers 502) | "API-ul nu răspunde" in a status block; recovery is covered by the earlier check with the API up | "Setări / Starea sistemului / API-ul nu răspunde", `role="status"` | pass |
| E7 | Browser console on a warm dev server (`/history`) | no errors or warnings | 0 errors, 0 warnings | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| In development, the first page load after a cold Vite cache logs `504 (Outdated Optimize Dep)` for `vuetify_components_VList.js` and `VNavigationDrawer.js`: Vite finds the Vuetify components late and re-optimizes; the next load is clean (E7). It does not affect the build or the tests | minor |
| The manual checks in `README.md` still describe the old home page and header (e.g. "Open `http://localhost:5173/`: Household Cleaning and API-ul funcționează"); the status is now on `/settings` inside the shell. For task-doc-updates | minor |

## Decision

pass: continue with task-gitops.
