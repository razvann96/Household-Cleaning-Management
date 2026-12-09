---
task: pwa-install
artifact: test-report
round: 1
tested_commit: f484060
verdict: pass            # pass | fail
---

# Test report: pwa-install, round 1

## Environment

- Node 24.15.0, npm 11.12.1, Windows 11 Pro; OpenJDK 21.0.13; Firestore and Auth emulators (`demo-household-cleaning`, started empty, then `seed:catalog` and `seed`); Playwright Chromium (desktop, plus a 360 px iPhone user-agent context)
- Temporary `api/.env` and `web/.env.local` from the examples, deleted afterwards

## Automated tests

- Clean install (`npm ci` in both parts), build, test and lint from `AGENTS.md`
- web: 249 passed, 0 failed, 0 skipped (34 files); no missing-key warning
- API: 188 passed, 0 failed, 0 skipped on the second run. The first run hung in `test/seed-demo.test.js` (177 tests had passed; the child process stayed connected to the emulator on 8080 for 9 minutes, `--test-timeout=0`) and was stopped. The task changes no API file; see Known issues
- lint: no problems; build: PWA `generateSW`, precache 47 entries (1493.67 KiB)

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 | yes | pass |
| T6 | yes | pass |
| T7 | yes | pass |
| T8 | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | E1 | pass |
| R2 | E2 | pass |
| R3 | E3, E4, E5 | pass |
| R4 | T5, E6, E7 | pass |
| R5 | T1, T4, E8, E9 | pass |
| R6 | T2, E11 | pass |
| R7 | T3, T6, E10, E12 | pass |
| R8 | T6, T7, E9, E10 | pass |
| R9 | T1, T2, T5, T8, E9, E11 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Read `web/dist/manifest.webmanifest`, check each icon file in `dist/` | name, short name, RO description, `start_url` `/`, standalone, colours, icons 192, 512, maskable 512 present | "Household Cleaning", "Cleaning", "Planificator calm pentru curățenia casei.", `lang` ro, `/`, standalone, `#0f766e`, `#f8fafc`; icons 64, 192, 512, maskable 512, all files exist; served as `application/manifest+json` | pass |
| E2 | Read the head of `web/dist/index.html` | manifest, apple-touch-icon and theme-color | `rel="manifest"`, `theme-color #0f766e`, `favicon.ico`, `logo.svg`, `apple-touch-icon-180x180.png` | pass |
| E3 | Read `web/dist/sw.js` | `/api/` denied for the navigation fallback, no runtime caching | `denylist:[/^\/api\//]`; one `registerRoute` (the navigation route); `/api` appears only in the denylist | pass |
| E4 | `vite preview` with the API up; open `/sign-in`, reload, `fetch('/api/health')`, list Cache Storage | worker active and controlling; live API answer; no `/api/` entry | worker `activated` at `/sw.js`, page controlled; 200 with the current `uptimeSeconds`; one precache with 47 entries, 0 under `/api/` | pass |
| E5 | With the worker active, navigate to `/api/health`, then to `/settings` | `/api/` from the network, the app route from the worker | `/api/health`: 200 JSON, not from the worker; `/settings`: 200 from the worker | pass |
| E6 | With the page open on preview, rebuild with a different bundle, reload | "New version available" with Reload at the top | a waiting worker; the snackbar "New version available / Reload" | pass |
| E7 | Press Reload | the new worker activates and the page reloads with the new bundle | the page reloaded with `index-DyMTgCgT.js` (was `index-DXVIrxRS.js`), no waiting worker, no snackbar | pass |
| E8 | On preview in Chromium, record `beforeinstallprompt` | the browser fires it once the worker is active | fired on `/sign-in` | pass |
| E9 | Dev server, new account "Add new account" → Onboarding; dispatch a `beforeinstallprompt` with a fake `prompt`; press Install | no card before; card with Install after, default prevented; one `prompt()`; the card hides | no card; card "Instalează aplicația" with the RO intro and "Instalează" (44 px high); `defaultPrevented` true; `prompt` called once; card gone | pass |
| E10 | Settings as `demo-apartment-1`, desktop Chromium, before and after the event | no "App" section without an event; with one, the section between "Timpul meu și mementourile" and "Starea sistemului" | none before; "Aplicația" with the card and Install after, in that order | pass |
| E11 | Settings at 360 px with an iPhone Safari user agent; then EN | the iOS steps, no Install button, no horizontal scroll; English texts | RO: "Pe iPhone și iPad o instalezi din Safari:", Share and „Adaugă pe ecranul principal” steps, no button, no horizontal scroll; EN: "App", "Install the app", "Tap Share (…)", "Choose “Add to Home Screen”." | pass |
| E12 | Settings with `display-mode: standalone` matching, then dispatch the event | no section, no card | no section, no card | pass |

Not checked: the browser's real install dialog and an installed window (headless Chromium; E8 shows the real event fires, E9 the button's call), and a physical iPhone. These depend on the browsers, not on the task's code.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The API suite can hang or fail one file at a time (here: `test/seed-demo.test.js` hung with no timeout; review round 1: `chores-write.test.js` failed; dev log: `households.test.js` failed); a rerun passes 188/188. Outside this task (no API change) | minor (test reliability) |
| Review F1 and F2 accepted as debt: `/__/` not in the navigation-fallback denylist; the update snackbar cannot be dismissed without reloading (seen in E6) | minor |

## Decision

Pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
