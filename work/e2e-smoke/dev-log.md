---
task: e2e-smoke
artifact: dev-log
plan_version: 1
round: 2                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: e2e-smoke

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

## Increment 1: plan step "1. Dependency and script"

- Commit: `6167437` chore(e2e-smoke): add Playwright and the test:e2e script
- Changes: `web/package.json`: dev dependency `@playwright/test` 1.65.2 (exact), script `test:e2e` as in the plan; `web/package-lock.json`: the lock entries
- Decisions: none
- Tests: none in this step; lint passes
- Review focus: the script's nested quoting (`\"npx playwright test\"`), which works from `web/` on Windows (checked in increment 3)
- Deviation from the plan: none. `npm audit` reports the same 11 findings before and after the install (SEC-10: none new)

## Increment 2: plan step "2. Playwright config"

- Commit: `3ac8f8d` chore(e2e-smoke): configure Playwright with the API and web servers
- Changes: `web/playwright.config.js`: Chromium project, `use` options, timeouts, the API and Vite `webServer` entries with explicit env
- Decisions: `cwd: path.resolve(import.meta.dirname, "../api")` (critique suggestion), not the bare relative path
- Tests: none in this step; lint passes
- Review focus: `webServer.env` is merged over `process.env` by Playwright, so `PATH` and the emulator variables of `emulators:exec` stay; `GOOGLE_APPLICATION_CREDENTIALS: ""` clears a key path from the shell
- Deviation from the plan: none here; the auth host changed in increment 3

## Increment 3: plan step "3. The spec"

- Commit: `ac09b10` test(e2e-smoke): add the sign-in to check-off smoke journey
- Changes: `web/e2e/smoke.spec.js`: the journey R2–R5; `web/playwright.config.js`: `VITE_FIREBASE_AUTH_EMULATOR_HOST: "localhost:9099"`; `web/vite.config.js`: `server.warmup.clientFiles: ["./src/views/*.vue"]`
- Decisions: the sign-in URL check is `/\/sign-in(\?|$)/`, because the guard adds `?redirect=/`
- Tests: T1–T4 in one test: popup sign-in lands on `/onboarding`; "Garsonieră" gives 4 room cards; the new chore is on `/chores`; Done shows `<title>: gata`, removes the row, and after a reload (plan loaded: `room-open` visible) the row is still gone
- Review focus: the two deviations below; `getByTestId(...).locator("input")` for Vuetify fields
- Deviation from the plan:
  1. Auth emulator host `localhost:9099` for the web app (plan: `127.0.0.1:9099` from `firebase.json`). Why: in Playwright's headless Chromium, the emulator's helper iframe at `127.0.0.1:9099` inside the `localhost:5173` page (cross-site) never finishes loading `apis.google.com/js/api.js`, so it never relays the popup's auth event and the sign-in hangs (seen in the trace: status -1, `gapi` undefined in the iframe). Same-site `localhost` fixes it. Impact: none outside the test; the Node side keeps `127.0.0.1`.
  2. `web/vite.config.js` (not in the plan's file list): dev-server warmup of the views. Why: `vite-plugin-vuetify` adds component imports only when a lazy view is transformed, so after the household was created Vite found new dependencies and reloaded the open page (`optimized dependencies changed. reloading`), which sent the test back to Onboarding. Impact: development only (`server` options do not apply to the build); dev start transforms the views at once. Files: 7 of 10, still within budget.

## Increment 4: plan step "4. Lint and ignores"

- Commit: `5e8a428` chore(e2e-smoke): lint the e2e files and ignore Playwright output
- Changes: `web/eslint.config.js`: ignore `test-results`, `playwright-report`; Node globals for `playwright.config.js` and `e2e/**`; `web/.gitignore`: the four Playwright output paths
- Decisions: none
- Tests: lint reports nothing; `git status` shows no `test-results/` after a run
- Review focus: none
- Deviation from the plan: none

## Increment 5: plan step "5. Run"

- Commit: `a4a1eea` test(e2e-smoke): mark the Internet dependency of the popup sign-in
- Changes: `web/e2e/smoke.spec.js`: `TODO(TD-e2e-smoke-1)` at the popup step
- Decisions: the Internet dependency is recorded as a limitation (TD-e2e-smoke-1), not worked around: a test-only sign-in is out of scope
- Tests: the checks in Commands below
- Review focus: TD-e2e-smoke-1 against TEST-5
- Deviation from the plan: R6 checked with a temporary `emulator-data/marker.txt` (no such folder in this checkout) and temporary `api/.env`/`web/.env.local` with wrong values (project, emulator hosts, port); all removed afterwards

## Increment 6: fix F1a (test report round 1)

- Commit: `af5b4dd` test(e2e-smoke): wait for the chore title's autofocus before filling the form
- Changes: `web/e2e/smoke.spec.js`: wait until the title input is focused before filling; check the title and minutes values after filling; `exact: true` on the `Gata: <title>` button
- Decisions: the cause is in Vuetify, not the app: `useAutofocus` focuses the field in a `setTimeout(…, 50)` after it becomes visible (`vuetify/lib/composables/autofocus.js`), so a fill of the next field within those 50 ms sent its text to the title (the trace's `"title":"Smoke …1","minutes":15`). The app's `autofocus` stays: a person never types that fast
- Tests: T3, T4 (the same test); no failure at this step in the 170 runs below
- Review focus: the value checks point a recurrence at the dialog, not at the snackbar
- Deviation from the plan: none

## Increment 7: fix F1b (test report round 1)

- Commit: `116b480` test(e2e-smoke): wait for the emulator widget's scripts before adding an account
- Changes: `web/e2e/smoke.spec.js`: `popup.waitForURL(/\/emulator\/auth\/handler/, { waitUntil: "domcontentloaded" })` before the `#add-account-button` click
- Decisions: from the source (`api/node_modules/firebase-tools/lib/emulator/auth/widget_ui.js`): the button is in the HTML, but its click handler is attached by an inline script after a blocking `unpkg.com` script, so a click in between does nothing and `#email-input` stays hidden. The wait is anchored to the widget URL, because a new popup can still be on its first blank document when a bare `waitForLoadState` is called
- Tests: T1; F1b did not occur again in the 170 runs below, so it is fixed by analysis and not seen again, not reproduced and then fixed
- Review focus: none
- Deviation from the plan: none

## Increment 8: F1c (test report round 1), no code change

- Commit: none
- Changes: none
- Decisions: F1c had no trace. In this round, 3 of 110 runs failed the same way at different steps: one request on a loopback hop was dropped while the servers kept working: twice Chromium got `net::ERR_CONNECTION_REFUSED` from the running Vite server on an `/api` request (on `/chores` and on Today: the page shows its "server unreachable" state, as at F1c's room page), once Vite's proxy got `ECONNRESET` from the API on `PUT /api/me` (502, sign-in not finished); the API logged none of them. 2 more runs broke before the browser started (the runner crashed with 0xC0000409 while Vite started; the emulators stopped while starting), leaving servers on the ports. Ruled out: IPv6 (Vite binds `[::1]` only, but serving on `127.0.0.1` still failed 1 in 36, so the change was dropped); the app and API code (plain `fetch`, nothing resets sockets; no Vite proxy error for the refusals); loopback in general (20,000 Node-to-Node requests, 0 errors). With the Azure VPN client disconnected: 60 of 60 runs passed, no crash (by chance about 6% likely at the earlier rate). Conclusion: the machine's VPN client drops local connections now and then; nothing to fix in the test or the app
- Tests: the runs above (`test:e2e` with a temporary, uncommitted config adding Chromium's net log)
- Review focus: none
- Deviation from the plan: none; `retries: 0` stays as planned (the user chose to find the cause instead of retrying)

## Commands

| Command | Result |
| --- | --- |
| e2e: `npm --prefix web run test:e2e` | 1 passed, ~13 s (5 runs, the first with an empty `node_modules/.vite`); exit 0 |
| test: `npm --prefix api test` | 207 passed, 0 failed |
| test: `npm --prefix web run test:unit -- --run` | 249 passed, 0 failed (34 files, none from `e2e/`) |
| build: `npm --prefix web run build` | ok |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems |
| audit: `npm --prefix web audit` | 11 findings, the same before and after `@playwright/test` |
| R1: port 3000 taken | Playwright: `http://localhost:3000/api/health is already used`; exit 1 |
| R1: port 9099 taken | emulators: `Port 9099 is not open on 127.0.0.1`; exit 1 |
| R6: temporary `emulator-data/`, wrong `api/.env` and `web/.env.local` | passed; `emulator-data/` file times unchanged, nothing added |
| round 2, e2e: `test:e2e` after the F1a/F1b fixes, VPN connected | 110 runs: 105 passed, 3 failed (dropped loopback connection, increment 8), 2 broke at start-up |
| round 2, e2e: `test:e2e`, VPN disconnected | 60 runs: 60 passed, ~25 s each |
| round 2, test: `npm --prefix web run test:unit -- --run` | 249 passed, 0 failed |
| round 2, lint: `npm --prefix web run lint` | no problems |

## Notes for testing

- Setup once: `install`, then `npx --prefix web playwright install chromium`; Java 21 for the emulators; Internet access (TD-e2e-smoke-1).
- Run `npm --prefix web run test:e2e` with nothing on ports 3000, 5173, 8080, 9099, 9199. A crashed run (not a failing test) can leave the API and Vite running on 3000/5173: stop them before the next run.
- Disconnect a VPN client (Azure VPN here) before the runs: while it was connected, about 1 run in 35 lost a local connection (increment 8).
- A failing run keeps a trace in `web/test-results/` (`npx --prefix web playwright show-trace <trace.zip>`).
- The Vite log may show one `Could not reach Cloud Firestore backend` line; the test still passes.
- A run just before midnight (Europe/Bucharest) could split "today" between check-off and reload.
