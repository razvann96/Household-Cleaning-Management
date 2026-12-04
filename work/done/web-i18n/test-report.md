---
task: web-i18n
artifact: test-report
round: 1
tested_commit: e5adcbd
verdict: pass            # pass | fail
---

# Test report: web-i18n, round 1

## Environment

- Node.js 24.15.0, npm 11.12.1, Windows 11 Pro (10.0.26300)
- Browser: Chromium through Playwright, against `vite` dev (5173, `--host`) and `vite preview` of the production build (4173); a phone on the same Wi-Fi (checked by the user)
- API: `npm --prefix api start` (no `api/.env`, no Firestore yet); `localStorage` cleared before and after the checks

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: succeeds; test: API 7 passed, web 12 passed, 0 failed, 0 skipped; lint: no problems

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes, `src/__tests__/App.spec.js` | pass |
| T2 | yes, `src/i18n/__tests__/index.spec.js` | pass |
| T3 | yes, same | pass |
| T4 | yes, same | pass |
| T5 | yes, `src/i18n/__tests__/locales.spec.js` (3 tests: non-empty, `common`, `home`) | pass |
| HomeView, http (existing) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E2 | pass |
| R2 | T2, E3 | pass |
| R3 | T3, E4 | pass |
| R4 | T4, E5 (production build) | pass |
| R5 | T1, T2, E1, E3, E4 | pass |
| R6 | T5, E1 | pass |
| R7 | T1 (label), E6, E7, E8, E9 (phone, by the user) | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Empty storage, open `/`, click EN | Romanian texts, RO pressed; then English texts, EN pressed, `<html lang="en">`, group label `Language` | "API-ul funcționează / Pornit de 8 s" → "API is working / Up for 8 s"; `aria-pressed` RO `false`, EN `true`; lang `en`; saved `en` | pass |
| E2 | Set `window.__marker` before the click on EN | No reload | marker kept, one navigation entry | pass |
| E3 | Reload after EN, then click RO | English after reload; RO switches back | lang `en` after reload; after RO: Romanian, lang `ro`, saved `ro` | pass |
| E4 | Save `fr`, reload; save `<script>`, reload | Romanian, lang `ro` | Romanian, lang `ro`, RO pressed in both cases | pass |
| E5 | Production build, `Storage.prototype.getItem`/`setItem` throw `SecurityError` (init script); open `/`, click EN | Starts in Romanian, switches to English, no page error | both storage calls reached and caught; Romanian → English, EN pressed, lang `en`; 0 page errors | pass |
| E6 | Widths 360, 768, 1440 px | Header on one line, `scrollWidth <= clientWidth`, buttons ≥ 44 px, no overlap with `<h1>` | all widths: one line, scrollWidth = clientWidth, buttons 44×44 px, header 60 px above `<h1>` | pass |
| E7 | Keyboard: Tab, Tab, Enter | Focus RO, then EN; Enter switches; focus visible | focus RO → EN; Enter sets `en`; default focus outline shown | pass |
| E8 | Accessibility tree of the header | Group with the translated label, pressed state | `banner > group "Language" > button "RO", button "EN" [pressed]` | pass |
| E9 | Phone (user), `http://<LAN IP>:5173` | Header on one line, no sideways scroll, tap EN switches | works as expected (user's report) | pass |
| E10 | Unknown route `/does-not-exist` | Header still shown | switcher shown above the empty view | pass |
| E11 | README manual checks: web 1–3 (health through the proxy; API stopped, then EN; API started again, reload); API curls for 200, 404, 400, 413. Not rerun: invalid `PORT` and graceful shutdown (API untouched by this task) | 200 JSON; "API-ul nu răspunde" → "API unreachable"; page recovers; the README's statuses and bodies | `{"status":"ok",…}`; texts as expected; "API-ul funcționează" after restart; 200 with `nosniff`, 404, 400, 413 with the README's bodies | pass |
| E12 | Dev server (`npm --prefix web run dev`), storage blocked as in E5 (simulated by patching `Storage.prototype`; a real browser setting not tried) | App starts | blank page: `@vue/devtools-kit` (`getTimelineLayersStateFromStorage`) throws twice, from the devtools plugin and from the pre-bundled `@vue/devtools-api` that pinia and vue-router load in dev, before `main.js` mounts; production build unaffected (E5) | fail (outside scope, see Known issues) |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| In development only, `@vue/devtools-kit` (loaded by `vite-plugin-vue-devtools` and by `@vue/devtools-api` through pinia and vue-router) reads `localStorage` unguarded, so with storage blocked the dev server shows a blank page; the production build works (E12). Predates this task: `web/package.json`, its lock file and `vite.config.js` are unchanged on this branch. Reproduced only with a patched `Storage.prototype` | low |

## Decision

Pass: continue with task-gitops.
