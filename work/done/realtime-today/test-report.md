---
task: realtime-today
artifact: test-report
round: 1
tested_commit: 5c43f93
verdict: pass            # pass | fail
---

# Test report: realtime-today, round 1

## Environment

- Node.js v24.15.0, Windows 11 Pro 10.0.26300, Temurin JDK 21.0.13.1; Firebase emulators (Firestore 8080, Auth 9099, project `demo-household-cleaning`, in memory, no import/export) seeded with `run seed:catalog` and `run seed`; API and Vite dev server with `api/.env` and `web/.env.local` copied from the examples (deleted afterwards); Playwright Chromium, two isolated browser contexts

## Automated tests

- Clean install (`npm ci` in both parts), build (built; only the existing chunk-size warning), test: API 158 passed, 0 failed, 0 skipped; web 241 passed (31 files), 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`firestore-rules-members.test.js`, "let a member get a chore, list the chores and query the completions") | pass |
| T2 | yes (same file, "deny … to a non-member and to a signed-out user") | pass |
| T3 | yes (same file, "deny a member every write and every other path") | pass |
| T4 | yes (`firestore-rules.test.js`, unchanged) | pass (in the emulator suite) |
| T5 | yes (`firebase.spec.js`, `describe("firestoreEmulator")`) | pass |
| T6 | yes (`householdListener.spec.js`, "listens to the chores and to the completions …") | pass |
| T7 | yes (same file, "stops both listeners and a pending refetch, and reports a listener error") | pass |
| T8 | yes (`TodayView.spec.js`, "listens to the household from the earliest start of the plan's day …") | pass |
| T9 | yes (same file, "shows Live once both listeners work, and Updates paused after an error …") | pass |
| T10 | yes (`locales.spec.js`, `it.each` over features, includes `today`) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E2 | pass |
| R2 | T2, E3, E13 | pass |
| R3 | T3, T4, E4 | pass |
| R4 | T5, E1 | pass |
| R5 | T6, T8, E5, E6 | pass |
| R6 | T6, T8, E6–E9, E12 | pass |
| R7 | T7, T8, E10, E11 | pass |
| R8 | T7, T9, E13, E14 | pass |
| R9 | T9, T10, E15 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `npm --prefix web run build` with both emulator hosts in `web/.env.local`; inspect `dist/assets/index-*.js` | no emulator connection in `getAppDb` | `getAppDb` compiles to `zD\|\|=fD(BD())` (getFirestore only); `127.0.0.1:8080` appears once, in the inlined `import.meta.env` object | pass |
| E2 | Emulator REST with a `demo-apartment-1` token: list `chores`, list `completions`, `runQuery` completions `doneAt >=` | 200 | 200, 200, 200 | pass |
| E3 | Same lists with a `demo-studio-1` (non-member) token and with no token | 403 | 403 ×4 | pass |
| E4 | Member token: read household, list `rooms`, list `stats`, read `users/demo-apartment-1`, read `catalogRoomTypes/kitchen`; PATCH and DELETE a chore, create a completion; list chores of an unknown household | 403 | 403 for all | pass |
| E5 | Sign in as `demo-apartment-1`, open Today | plan shows, chip "Actualizat live" | as expected | pass |
| E6 | With Today open, `POST …/office--office-dust-desk/completions` as `demo-apartment-2` (curl) | row leaves without reload; one plan refetch | row left; plan GETs: initial + 1 | pass |
| E7 | `DELETE` that completion as `demo-apartment-2` | row comes back, no spinner | row back; 0 progress/skeleton elements seen (MutationObserver) | pass |
| E8 | As `demo-apartment-2` through the API: PATCH a chore's minutes, POST a one-off chore for member 1, DELETE it | each shows on the open page within ~2 s, no spinner | 1447 ms, 1441 ms, 1431 ms; no spinner; chip Live | pass |
| E9 | Two windows (isolated contexts) as `demo-apartment-1`: "Gata" then "Anulează" in window 2 | window 1 updates within ~2 s, summary follows | 1428 ms ("Mai ai 15 din 30 min · 15 min făcute"), undo 1329 ms; no spinner. First attempt: window 1 stayed stale under "Live", see E16 | pass |
| E10 | Window 1 goes to Rooms; change a chore through the API | no plan GET from window 1 | 0 | pass |
| E11 | Window 2 presses "Ieșire"; same change | no plan GET from window 2 | 0 | pass |
| E12 | Back to Today in window 1, then a change; two more revisits with no change; a reload | listeners restart; first snapshots fetch nothing | update shown, 1 refetch; clean revisits and reload: 1 plan GET each. Revisit after a change made while away: 2 GETs (cached first snapshot, then the server's newer one; harmless) | pass |
| E13 | Remove `demo-apartment-1` from `memberIds` (emulator admin) with Today open; wait 10 s; then PATCH a chore as member 2 and wait 15 s | listener denied, no data to the removed member | no change until the next write; after it the chip reads "Actualizări oprite", no plan GET, the row keeps its old minutes, no alert | pass |
| E14 | Deny-all rules loaded into the emulator (REST, no repo change), revisit Today; "Gata", "Anulează" | "Actualizări oprite", plan and actions work, no error state | chip paused, 0 alerts, Done removed the row (summary 14/30), Undo restored it; real rules restored, next visit "Actualizat live" | pass |
| E15 | Switch to EN while paused and while live; 360 px width | "Updates paused", "Live"; no horizontal scroll | as expected | pass |
| E16 | Window 2 signed in through the emulator popup as the same user while window 1 was open; then "Gata" in window 2 | window 1 updates | listener fired, both refetches got 401 (API log), plan stayed stale under "Actualizat live"; after `getIdToken(true)` in window 1 everything worked (E9). Likely cause (inferred): the Auth emulator invalidated the user's earlier tokens on the popup sign-in (a member-2 CLI token also turned 401 after a popup sign-in) | note, see known issues |
| E17 | Stop the emulators with Today open; watch the chip 30 s | plan stays usable | rows stay, no alert; chip stays "Actualizat live" (the SDK goes offline and retries; no listener error). The plan's manual check expected "Updates paused" | note, see known issues |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| A failed silent refetch (`plan.refresh()`, e.g. a 401 or 5xx) leaves the old plan under a "Live" chip with no sign (E16) | low |
| A lost connection (network or Firestore down) keeps the chip on "Live", because the SDK retries offline without an error; only listener errors show "Updates paused" (E17). The plan's manual check and the dev log's note expect "paused" | low |
| A member removed from `memberIds` keeps an open listener until the next change to the household's chores or completions, which is then denied (E13) | low |
| Development only: signing in through the Auth emulator popup as a user who is already signed in elsewhere makes that session's API calls answer 401 until its token refreshes (E16, inferred cause) | low |

## Decision

pass: continue with task-gitops.
