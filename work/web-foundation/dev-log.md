---
task: web-foundation
artifact: dev-log
plan_version: 1
round: 1                 # +1 for each fix round after a review or a test report
status: done             # in-progress | done
---

# Development log: web-foundation

One entry per increment, in commit order: a plan step, or a fix in a fix round. The code review reads the increments one by one, so each entry says what the reviewer needs to know about its commit.

Commit grouping (deviation, applies to all increments): the plan's steps are committed as 1, 3+4, 5, 6, 7, 2+8, so that test, lint and build pass after every commit (GIT-3, critique suggestion). Step 3 alone would fail the new `prettier --check`; Step 2 alone would break `main.js` and leave Vitest with no test file. Step 9 (tests and checks) is spread over the commits of the code it tests.

## Increment 1: plan step "1. Scaffold, unchanged"

- Commit: `a0248c8` chore(web-foundation): scaffold web app with create-vue 3.24.0
- Changes: `web/**`: create-vue output from `npm create vue@3.24.0 --yes -- --router --pinia --vitest --eslint --prettier web`, plus `package-lock.json` from `npm install`; nothing edited
- Decisions: none
- Tests: create-vue's `HelloWorld.spec.js` passes; `npx oxlint .` and `npx eslint .` exit 0 (the scaffold's `lint` script would have applied `--fix`, so it was not run)
- Review focus: generated code only; skip or skim
- Deviation from the plan: none

## Increment 2: plan steps "3. Dependencies and scripts" and "4. Formatting and lint configuration"

- Commit: `3f70f01` chore(web-foundation): make web lint a pure check with prettier defaults
- Changes:
  - `web/package.json`: `name` `household-cleaning-web`; scripts as in the plan (`lint:oxlint`, `lint:eslint` without `--fix`/`--cache`, new `lint:prettier`, `format` = `prettier --write .`); `vue-i18n ^11.4.25` added; `prettier` `3.9.6` → `^3.10.2`
  - `web/package-lock.json`: regenerated
  - `web/.prettierrc.json`: `{}`; `web/.editorconfig`: `max_line_length = 100` removed; `web/.prettierignore`: new, `package-lock.json` and `coverage/`
  - `web/eslint.config.js`: `app/project-rules` (`eqeqeq`, `prefer-const`, `no-var`, `curly`) appended after `skipFormatting`
  - all other generated files (demo components, `main.js`, `vite.config.js`, …): reformatted by `npm run format` only
- Decisions: `run-s "lint:*"` runs in declaration order: oxlint, ESLint, then Prettier; `format` was moved after them only for readability
- Tests: unchanged (`HelloWorld.spec.js`); `npx eslint --print-config src/main.js` shows the four rules active at level 2
- Review focus: `package.json` scripts (no `--fix`, no `--cache`) and the rule block position in `eslint.config.js`; the rest of the diff is formatting
- Deviation from the plan: committed together (see the note above)

## Increment 3: plan step "5. Vite configuration"

- Commit: `92ccf3d` feat(web-foundation): proxy /api to the api in the vite dev server
- Changes: `web/vite.config.js`: `define` with the three vue-i18n flags; `server.proxy` `/api` → `http://localhost:3000`
- Decisions: none
- Tests: none for this step (R3 is manual, see Notes for testing)
- Review focus: none
- Deviation from the plan: none

## Increment 4: plan step "6. HTTP client"

- Commit: `be95554` feat(web-foundation): add the http client with one ApiError type
- Changes: `web/src/api/http.js`: new; `ApiError`, `request`, `get`, private `readJson`; `web/src/api/__tests__/http.spec.js`: new
- Decisions: `readJson` checks `content-type` with `includes("application/json")`, so `application/json; charset=utf-8` (Express) is accepted
- Tests: T1 POST sends JSON under `/api` with `Content-Type` and returns the parsed body; T2 404 `{ error }` → `ApiError` 404, the API's message, `fields` `{}`; T3 rejected `fetch` → `ApiError` status 0. Stubs use `Response.json(body, { status })` (critique suggestion)
- Review focus: error mapping in `request` (non-JSON error body, `fields` only on 400); `readJson` swallowing a JSON parse error on purpose
- Deviation from the plan: none

## Increment 5: plan step "7. i18n"

- Commit: `68f6b89` feat(web-foundation): set up vue-i18n with romanian and english messages
- Changes: `web/src/i18n/index.js`: `DEFAULT_LOCALE`, `createAppI18n(locale)`; `web/src/i18n/ro.json`, `en.json`: the five keys of the plan; `web/src/i18n/__tests__/locales.spec.js`: new
- Decisions: none
- Tests: T6 flattened, sorted keys of `ro.json` and `en.json` are equal
- Review focus: Romanian diacritics and the `…` character in `ro.json` (checked: comma-below ș/ț, no cedilla ş/ţ)
- Deviation from the plan: none

## Increment 6: plan steps "2. Remove the demo content" and "8. App, router and home page"

- Commit: `2f7bd6f` feat(web-foundation): show the api status on the home page
- Changes:
  - deleted: `src/components/**` (with `HelloWorld.spec.js`, `icons/`), `src/stores/counter.js`, `src/views/AboutView.vue`, `src/assets/**`, `web/README.md`
  - `web/index.html`: `lang="ro"`, title `Household Cleaning`
  - `web/src/main.js`: no CSS import; Pinia, i18n, router in one chain
  - `web/src/App.vue`: only `<RouterView />`
  - `web/src/router/index.js`: one lazy route `/`
  - `web/src/views/HomeView.vue`: rewritten; `status` (`loading`/`ok`/`unreachable`) and `uptimeSeconds` refs, `get("/health")` in `onMounted`
  - `web/src/views/__tests__/HomeView.spec.js`: new
- Decisions: in the `ok` state the two texts are separated by `<br />` instead of a typed separator such as `·`, so the template holds no text of its own (VUE-5)
- Tests: T4 (`en`): `get("/health")` called, `home.checking` before `flushPromises()`, then `home.apiWorking` and `Up for 42 s`; T5 (`ro`): rejected `get` → `home.apiUnreachable`. Both compare with the JSON values
- Review focus: `HomeView.vue` treats a 200 without `status: "ok"` as unreachable; `vi.resetAllMocks()` in `afterEach` resets the module mock between tests
- Deviation from the plan: committed together (see the note above)

## Commands

| Command | Result |
| --- | --- |
| install: `npm --prefix api ci && npm --prefix web ci` | succeeded |
| test: `npm --prefix api test && npm --prefix web run test:unit -- --run` | API 7 passed, 0 failed; web 6 passed (3 files), 0 failed; exits |
| lint: `npm --prefix api run lint && npm --prefix web run lint` | no problems, exit 0; `git status --porcelain` empty afterwards |
| build: `npm --prefix web run build` | succeeded; `HomeView` is its own chunk |
| `git ls-files web/src` | none of the demo files (R1) |

## Notes for testing

- Start the API without `.env`: `PORT=3000 node api/src/server.js` (or `npm --prefix api run dev` with `api/.env` from `.env.example`), then `npm --prefix web run dev`.
- Checked with curl through the dev server: `GET http://localhost:5173/api/health` with the API up → `200 {"status":"ok","uptimeSeconds":2}` (manual step 1); `GET http://localhost:5173/` → `lang="ro"` and the new title. With the API stopped, the proxy answers `502 Bad Gateway` with `Content-Type: text/plain` (the plan expected a 500).
- Checked in a browser (Playwright, Chromium, 360 × 740): with the API up, `/` shows "Household Cleaning" and "API-ul funcționează / Pornit de 7 s", with no console warning (manual step 2); after stopping the API and reloading, "API-ul nu răspunde" (manual step 3). The only console entry is the browser's own "Failed to load resource … 502" for `/api/health`, which is expected.
- Not checked: touch targets (the page has no interactive element yet).
