---
task: e2e-smoke
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: End-to-end smoke test and usage instructions

## Summary

Add Playwright (`@playwright/test` 1.65.2, dev only) to `web/` with one spec that drives the real journey: Google sign-in through the Auth emulator popup, a household from the "Garsonieră" template, a new chore, its check-off on Today. `npm --prefix web run test:e2e` wraps Playwright in `firebase emulators:exec` (in-memory emulators), and Playwright's `webServer` starts the API (after writing the catalog) and the Vite dev server with explicit environment, so neither `.env` file is read (R6). No production code changes. The README "Usage" section (R8) is written in phase 8.

## Context

- `docs/standards/testing.md` TEST-1: Playwright allowed for `web/e2e/*.spec.js`, run with `npm --prefix web run test:e2e`, separate from the unit suites.
- `api/package.json`: `firebase-tools` 15.38.1 is an api dev dependency; the `emulators` script imports/exports `emulator-data/`, so it is not reused (R6). Checked: from `web/`, `npm --prefix ../api exec -- firebase emulators:exec --only auth --project demo-household-cleaning "node -p process.cwd()"` finds the root `firebase.json` and runs the child in `web/`.
- `firebase.json`: Auth 9099, Firestore 8080, Storage 9199; `emulators:exec` starts no UI and fails on a taken port.
- `api/src/config.js`, `server.js`: `PORT`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`; `api/src/catalog/seed.js` writes the catalog to `FIREBASE_PROJECT_ID`. `npm run dev` and `seed:catalog` load `api/.env`: not used.
- `api/src/routes/health.js`: `GET /api/health` answers 200 without the database.
- `web/src/firebase.js`: emulators only in Vite dev (`import.meta.env.DEV`), from `VITE_FIREBASE_AUTH_EMULATOR_HOST` and `VITE_FIRESTORE_EMULATOR_HOST`. Vite docs: variables already in the process environment win over `.env` files, so `webServer.env` overrides `web/.env.local`.
- `web/vitest.config.js`: already excludes `e2e/**` (R7, no change). `web/eslint.config.js`: browser globals only.
- `web/src/i18n/index.js`: the locale is the saved one or `ro`, independent of the browser locale.
- Auth emulator popup (`firebase-tools/lib/emulator/auth/widget_ui.js`): `#add-account-button`, `#email-input`, `#display-name-input`, `#sign-in`.
- App selectors (existing, no new test IDs): `google-sign-in`, `template-studio`, `create-household`, room cards `a[href^="/rooms/"]`, `add-chore`, `chore-title`, `chore-minutes`, `chore-days`, `chore-more`, `chore-importance-3`, `chore-save`, Today's `room-open`, `done` (aria-label `Gata: <title>`), `undo-snackbar`.
- `api/src/db/users.js`: a new profile stores no `timeBudget`, so Today uses the default 30 minutes every weekday.
- `api/src/plan.js`: rank by priority (lateness / period × importance), then minutes; packing into the default 30-minute budget; a chore that does not fit goes to the collapsed `later` panel.

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json`, `web/package-lock.json` | modify | dev dependency `@playwright/test` 1.65.2; script `test:e2e` |
| 2 | `web/playwright.config.js` | create | Chromium project, base URL, timeouts, the API and web `webServer` entries with explicit env |
| 3 | `web/e2e/smoke.spec.js` | create | the journey (R2–R5) |
| 4 | `web/eslint.config.js` | modify | Node globals for `playwright.config.js` and `e2e/**`; ignore Playwright output |
| 5 | `web/.gitignore` | modify | `/test-results/`, `/playwright-report/`, `/blob-report/`, `/playwright/.cache/` |
| 6 | `README.md` | modify (phase 8) | "Usage" section and the e2e command (R8) |

## Steps

### Step 1. Dependency and script

`npm --prefix web install --save-dev --save-exact @playwright/test@1.65.2`. Exact, not `^`: the Chromium build that `playwright install` downloads is tied to the package version. The lock file is committed and `npm ci` installs it (GIT-4). Add to `web/package.json`:

```json
"test:e2e": "npm --prefix ../api exec -- firebase emulators:exec --only firestore,auth,storage --project demo-household-cleaning \"npx playwright test\""
```

No `--import` and no `--export-on-exit`: the emulators start empty and keep nothing (R6, TEST-4, TEST-5). `emulators:exec` stops the emulators and returns the child's exit code (R1). Install Chromium once: `npx --prefix web playwright install chromium`.

### Step 2. Playwright config

`web/playwright.config.js`: `testDir: "./e2e"`, `fullyParallel: false`, `workers: 1`, `retries: 0`, `reporter: "list"`, `timeout: 120_000`, `expect: { timeout: 15_000 }`, one project `chromium` (`devices["Desktop Chrome"]`), `use: { baseURL: "http://localhost:5173", locale: "ro-RO", timezoneId: "Europe/Bucharest", trace: "retain-on-failure" }`. The emulator hosts are constants from `firebase.json`, not read from the environment.

```js
const EMULATORS = { auth: "127.0.0.1:9099", firestore: "127.0.0.1:8080", storage: "127.0.0.1:9199" };
const PROJECT = "demo-household-cleaning";
webServer: [
  { // the catalog first, then the API; `node` directly, so api/.env is never loaded (R6)
    command: "node src/catalog/seed.js && node src/server.js",
    cwd: "../api",
    url: "http://localhost:3000/api/health",
    reuseExistingServer: false, // a running API fails the run instead of being reused
    env: { PORT: "3000", FIREBASE_PROJECT_ID: PROJECT,
      FIREBASE_STORAGE_BUCKET: `${PROJECT}.appspot.com`, FIRESTORE_EMULATOR_HOST: EMULATORS.firestore,
      FIREBASE_AUTH_EMULATOR_HOST: EMULATORS.auth, FIREBASE_STORAGE_EMULATOR_HOST: EMULATORS.storage,
      GOOGLE_APPLICATION_CREDENTIALS: "" },
  },
  { // Vite dev: the emulator hooks exist only in DEV; process env wins over .env.local
    command: "npm run dev -- --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: false,
    env: { VITE_FIREBASE_API_KEY: "demo-key", VITE_FIREBASE_AUTH_DOMAIN: `${PROJECT}.firebaseapp.com`,
      VITE_FIREBASE_PROJECT_ID: PROJECT, VITE_FIREBASE_AUTH_EMULATOR_HOST: EMULATORS.auth,
      VITE_FIRESTORE_EMULATOR_HOST: EMULATORS.firestore },
  },
],
```

The two servers do not depend on each other, so their start order does not matter; the API's `seed.js && server.js` makes the catalog exist before `/api/health` answers. Each `webServer` gets `timeout: 120_000` (a cold Vite start). A taken port 3000 or 5173 makes Playwright throw; a taken emulator port makes `emulators:exec` fail (scope constraint).

### Step 3. The spec

`web/e2e/smoke.spec.js`, one `test("a new member signs in, creates a household, adds a chore and checks it off on Today")` (TEST-6). `const run = Date.now()` gives each run its own data (TEST-4); e-mail `e2e-${run}@example.com`, name `E2E ${run}`, chore title `Smoke ${run}`.

1. R2: `page.goto("/")` → redirected to `/sign-in`. `const popupPromise = page.waitForEvent("popup")`; click `getByTestId("google-sign-in")`; in the popup: `#add-account-button`, fill `#email-input` and `#display-name-input`, click `#sign-in`. `await expect(page).toHaveURL(/\/onboarding$/)`.
2. R3: click `getByTestId("template-studio")`, then `getByTestId("create-household")`; `toHaveURL(/\/rooms$/)`; `expect(page.locator('a[href^="/rooms/"]')).toHaveCount(4)`.
3. R4: click the first room card; click `add-chore`; fill `chore-title` (the title), `chore-minutes` "1", `chore-days` "1"; open `chore-more`, click `chore-importance-3`; leave the due day empty ("Gol: e de făcut azi.", due today by default); click `chore-save`; the dialog closes (`chore-title` hidden). `page.goto("/chores")`; `expect(page.getByText(title)).toBeVisible()`.
4. R5: `page.goto("/")`; `const done = page.getByRole("button", { name: \`Gata: ${title}\` })`; click it. Expect `getByTestId("undo-snackbar")` to contain `${title}: gata` and `done` to have count 0. Reload; wait for `getByTestId("room-open")` (rendered only in the loaded branch), then `expect(done).toHaveCount(0)`.

Every 1 day, importance 3 and 1 minute give the chore the highest priority with the shortest time, so it is packed into the visible list within the 30-minute default budget, never into the collapsed `later` panel. Today has no "done" row: a completed chore leaves the plan. "Shows it as done" therefore means the "gata" notice and the row gone; after the reload, the row is still gone. Fill fields by test ID through their inner `input` (`getByTestId("chore-title").locator("input")`), since Vuetify puts the test ID on the wrapper (as `OnboardingView.spec.js` does with `household-name`).

### Step 4. Lint and ignores

`web/eslint.config.js`: add `"**/test-results/**"`, `"**/playwright-report/**"` to `globalIgnores`; add a block `{ name: "app/e2e", files: ["playwright.config.js", "e2e/**"], languageOptions: { globals: { ...globals.node } } }`. Prettier formats the new files (`npm --prefix web run format`). `web/.gitignore`: the four Playwright output paths of Files #5 (GIT-4). Lint must report nothing (JS-10, VUE-9).

### Step 5. Run

Run `test:e2e` once, then `lint`, `test` and `npm --prefix web audit` (SEC-10: no new finding from `@playwright/test`). Check `git status --short emulator-data` and the folder's timestamp before and after: unchanged (R6).

## Interfaces and data

- New command: `npm --prefix web run test:e2e` (exit 0 on success, non-zero on failure); one-time `npx --prefix web playwright install chromium`.
- New dev dependency: `@playwright/test` 1.65.2 in `web/`. No runtime dependency, no data model or configuration change.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/e2e/smoke.spec.js` | the popup sign-in lands on `/onboarding` | R2 | new |
| T2 | same test | the studio template gives 4 room cards | R3 | new |
| T3 | same test | the new chore is listed on `/chores` | R4 | new |
| T4 | same test | Done shows the "gata" notice, removes the row, and a reload keeps it removed | R5 | new |
| T5 | all suites | existing API and web tests still pass; Vitest does not collect `e2e/` | R7 | existing |

Commands: `npm --prefix web run test:e2e` (exit 0: R1); `lint` and `test` from `AGENTS.md` (lint reports nothing; Vitest's file list has no `e2e/`: R7); `npm --prefix web audit` (no new finding, SEC-10). Manual checks: with `npm --prefix api run dev` running, `test:e2e` fails with Playwright's "already used" message, and with `npm --prefix api run emulators` running it fails with the emulators' port message (R1); `emulator-data/` unchanged after a run, with `web/.env.local` pointing at other values (R6); README "Usage" reviewed in phase 8 (R8).

## Placeholders and tech debt

| Placeholder | Why | Removed by |
| --- | --- | --- |
| none | | |

## Size

- Production code: 0 lines; tooling and test about 130 lines in 5 files (config ~45, spec ~60, eslint ~6, package.json 2, .gitignore 4); new runtime dependencies: none (one dev tool)
- Increment budget: fits

## Risks

- The emulator popup markup changes with `firebase-tools`: the IDs come from the installed 15.38.1; a failure points at the popup step.
- Nested quoting of `"npx playwright test"` through `npm exec` on Windows and POSIX: the same pattern works in `api`'s `test` script; checked from `web/` with `node -p`.
- Playwright may not kill the Vite or API child on Windows (no graceful signals): it kills the process tree; check that ports 3000 and 5173 are free after a run.
- Template chores may also be due today: the chore's priority and 1-minute length keep it in the visible list (Step 3).
- Cold Vite compiles of lazy pages are slow: 120 s test timeout, 15 s expect timeout.

## Changes since the previous version

None (first version).
