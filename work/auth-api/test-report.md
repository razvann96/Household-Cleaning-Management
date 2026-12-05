---
task: auth-api
artifact: test-report
round: 1
tested_commit: 50fdfc0
verdict: pass            # pass | fail
---

# Test report: auth-api, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13 (Temurin), Windows 11 Pro 10.0.26300
- Firebase emulators (firebase-tools 15.x): Firestore 127.0.0.1:8080, Auth 127.0.0.1:9099, project `demo-household-cleaning`; no real Firebase project
- Precondition: `git diff 256fa92 HEAD -- . ':!work'` is empty (reviewed commit = tested code)

## Automated tests

- Clean install (`npm --prefix api ci`, `npm --prefix web ci`), build: ok
- API (`npm --prefix api test`), run 3 times (review asked for repeats after the unexplained failure in `dev-log.md`): 50 passed, 0 failed, 0 skipped each time
- Web (`test:unit -- --run`): 46 passed, 0 failed (12 files)
- Lint (`npm --prefix api run lint`): nothing reported

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`/api/me answers 401 without a valid bearer token`) | pass |
| T2 | yes (`PUT /api/me creates the profile with 201, then refreshes it …`) | pass |
| T3 | yes (`GET /api/me answers 404 without writing before PUT …`) | pass |
| T4 | yes (existing household tests with a member token; `the household route reads through the injected store`) | pass |
| T5 | yes (`… 401 without a token and 403 to a user who is not a member`; 404 cases in `unknown or malformed ids answer 404 …`) | pass |
| T6 | yes (`after two seed runs every demo member exists once in Auth …`) | pass |
| T7 | yes (`the API serves the seeded household … to a member's token`) | pass |
| T8 | yes (`the seed refuses to write without an Auth emulator host`) | pass |
| T9 | yes (`the token command refuses a missing Auth emulator host and a non-demo project`; unknown uid in `seed-demo.test.js`, as the dev log records) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T2, E3–E3f, E11, E20 | pass |
| R2 | T2, E7, E8 | pass |
| R3 | T3, E6, E9, E12 | pass |
| R4 | T4, T5, E1–E4c, E10 | pass |
| R5 | T6, T8, E21, E19 | pass |
| R6 | T7, T9, E0, E1, E15–E18 | pass |
| R7 | T4, T7, full suite; `api/.env.example` has `FIREBASE_AUTH_EMULATOR_HOST`. README curls are task-doc-updates' (plan, Files) | pass |

## Exploratory checks

Flow from `dev-log.md`, through the `api/.env` path (copied from `.env.example`), which the automated checks do not cover: `run emulators`, `run seed` (twice), `run seed:catalog`, `run dev`, `run --silent token`, curl.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E21 | `npm --prefix api run seed` twice, then list Auth emulator users | exit 0, same counts; 4 demo users, once each, with name and e-mail | "3 members" / "1 members" both runs; 4 users `demo-apartment-1..3`, `demo-studio-1` with names and `<uid>@example.com` | pass |
| E0 | `npm --prefix api run --silent token -- demo-apartment-1` | exit 0, only a token on stdout | exit 0, one JWT (559 chars), nothing else | pass |
| E1 | member token: `GET /households/demo-apartment`, `/rooms`, `/chores?due=today` | 200 | 200 each; no `memberIds` in the body | pass |
| E2 | `demo-studio-1` token on `/demo-apartment` and `/demo-apartment/chores` | 403 | 403 `Not a member of this household` | pass |
| E2c | `demo-studio-1` token on `/demo-studio` | 200 | 200 | pass |
| E3 | no header on `/demo-apartment` and `/nope` | 401 | 401 `Authentication required` | pass |
| E3c–f | `Basic abc`; `Bearer abc.def.ghi`; tampered token; `Bearer ` empty | 401 | 401 each | pass |
| E4 | member token on `/nope`, `/a%2Fb`, a 200-char ID | 404 | 404 `Household not found` each | pass |
| E5 | `GET /api/catalog/templates`, `GET /api/health` without a token | 200 (public) | 200 | pass |
| E6 | new emulator user (sign-up): `GET /api/me`, then read `users/{uid}` | 404, no document | 404 `Profile not found`; document absent | pass |
| E7 | `PUT /api/me` with a body `{householdIds, locale, displayName}` | 201, `Location: /api/me`, body ignored | 201, `Location: /api/me`, `locale: "ro"`, `householdIds: []`, name from the token | pass |
| E8–E9 | `PUT` again, then `GET` | 200, same profile | 200, same profile; no `createdAt` | pass |
| E10 | that new user on `/households/demo-apartment` | 403 | 403 | pass |
| E11 | `GET` and `PUT /api/me` without a token | 401 | 401 | pass |
| E12 | `GET /api/me` with `demo-apartment-1` (seeded profile) | 200 with `householdIds: ["demo-apartment"]` | as expected | pass |
| E13 | `POST /api/me` | 404 error format | 404 `Route POST /api/me does not exist` | pass |
| E14 | `PUT /api/me` with invalid JSON | 400 | 400 `Request body is not valid JSON` | pass |
| E15 | token command for unknown uid `nobody-e15` | exit 1, no user created | exit 1 "does not exist in the Auth emulator"; user count unchanged | pass |
| E16 | token command without a uid | exit 1 | exit 1, usage line | pass |
| E17 | token command with the Auth host empty, and removed from the env file | exit 1, DATA-7 message | exit 1 both | pass |
| E18 | token command with project `household-cleaning` (Auth host set) | exit 1 | exit 1 `must start with "demo-"` | pass |
| E19 | seed with the Auth host removed from the env file | exit 1, DATA-7 message | exit 1 | pass |
| E20 | API started without the Auth host, emulator token sent | 401 (unsigned token rejected) | 401 `Invalid or expired token` | pass |
| E22 | search the API logs for `Bearer` / `eyJ` (SEC-10) | no token logged | 0 matches | pass |

Cleanup: API and emulators stopped (no export: `emulator-data/` not created), temporary `api/.env` deleted, `git status` clean.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The web Rooms pages answer 401 until `auth-web-google` sends tokens (expected by the scope; recorded by task-doc-updates) | minor |
| The seed log says "1 members" for the studio (review F4) | cosmetic |

## Decision

Pass: continue with task-gitops. Accepted debt from the review (F1, F2) goes to `docs/TECH_DEBT.md` in task-doc-updates.
