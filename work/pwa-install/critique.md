---
task: pwa-install
artifact: critique
round: 1
plan_version: 1
verdict: changes-requested   # approved | changes-requested
---

# Plan critique: pwa-install, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | fail | R1–R3 by config + post-build checks (R3 network check in task-testing); R4 T5; R5 T1, T4; R6 T2; R7 T3 covers the card but not the Settings section around it (C1); R8 T6, T7; R9 T1, T2, T5, T8 |
| One logical increment; existing behavior keeps working | pass | card renders nothing in jsdom without an event; the global `useRegisterSW` mock keeps `App.spec.js` worker-free; `mountWithLocale` change is additive (TEST-7) |
| Within the increment budget (files, lines, dependencies) | pass | own estimate: about 190–210 lines in 9 code files (`vite.config.js`, `index.html`, store, 2 components, `App.vue`, 2 views, plus the `logo.svg` asset); locale JSON, `package.json` and the deleted favicon count as data/config, as in earlier critiques (`work/done/*/critique.md`). One runtime dependency, `workbox-window` (already a dependency of `vite-plugin-pwa`; peers `vite ^8`, `workbox-window ^7.4.1`, assets-generator `^2.0.0` confirmed with `npm view` on 2026-12-09) |
| Testable: essential tests mapped to requirements, commands given | pass | 5 new + 2 added + 1 existing test; build checks given as commands |
| Concise: under about 200 lines, snippets only for critical parts | pass | 183 lines; snippets for config and store only |
| Follows `docs/standards/` (rule IDs) | pass | VUE-2 store for state shared across pages and lifetimes; JS-8 pure `installMode`; JS-9 `?.` on `matchMedia`; VUE-5 texts; SEC-8 proxy; TEST-4 per-Pinia store. `SettingsView.vue` stays over VUE-1's 200 lines, already tracked as TD-member-settings-ui-F1 |
| Consistent with `docs/ARCHITECTURE.md` | pass | snackbar at top keeps clear of Today's Undo snackbar (D101); roadmap item 40 matches |
| No over-engineering | pass | no `devOptions`, no `runtimeCaching`, `offlineReady` ignored; Vitest fallback only if needed |
| Placeholders recorded, with what removes them | pass | none; iOS standalone sign-in becomes a known issue with follow-up `pwa-standalone-sign-in` |
| Snippets correct and secure | pass | `navigateFallbackDenylist` + no runtime caching keeps `/api/` on the network; prompt event cleared before `prompt()` (single use); `listen` guarded per store instance; `preview.proxy` is a valid Vite option; `dist` is ignored by ESLint and (via `.gitignore`) Prettier |
| Risks identified | pass | stale code, API caching, 2 MiB precache limit, `sharp` on Windows, plugin under Vitest |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| C1 | Step 6, Tests | The Settings `<section data-testid="app-section">` and its `<h2>` render unconditionally, while `InstallCard` renders nothing in `installed` and `none` modes. Every installed app, and desktop Firefox or Safari, shows a bare "Aplicația" heading over nothing (R7: hidden when installed or no install path). | Hide the whole section when the card is hidden: move the heading into the card (a heading slot/prop, or the card renders its own `h2` in Settings), or gate the section on the store's mode. Extend T3 (or T6) so that, with no install path, `app-section` is absent. This also removes the duplicate `install.title` (card title + section heading). |

## Suggestions

- If the card keeps a title of its own after C1, give it a distinct key (for example `install.cardTitle`, "Instalează aplicația" / "Install the app") so the Settings heading and the card title do not repeat the same word.
- T2: `navigator.userAgent` is a getter on `Navigator.prototype` in jsdom; if `vi.spyOn(navigator, "userAgent", "get")` refuses it, use `vi.spyOn(Navigator.prototype, "userAgent", "get")`.
- Store: each test that mounts `App` with a new Pinia adds `window` listeners that are never removed. Harmless (each writes only its own store), but worth a line in `dev-log.md` if a spec ever sees a stray event.

## Decision

changes-requested: run task-planning again (C1).
