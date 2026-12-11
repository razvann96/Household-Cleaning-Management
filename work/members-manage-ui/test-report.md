---
task: members-manage-ui
artifact: test-report
round: 1
tested_commit: cb4e298
verdict: pass            # pass | fail
---

# Test report: members-manage-ui, round 1

## Environment

- Node 24.15.0, OpenJDK 21.0.13.1, Windows 11 Pro 10.0.26300; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog`; API and Vite dev server started by the Playwright config (no `.env` files); Playwright headless Chromium, `ro-RO`, Europe/Bucharest; new emulator accounts per run (owner Ana, members Bogdan and Cora)

## Automated tests

- Preconditions: review round 1 `approved` at `0443114`; `git diff 0443114 HEAD -- . ':!work'` prints nothing
- Clean install (`npm ci` in both parts) and test command: API 251 passed, 0 failed, 0 skipped; web 378 passed, 0 failed, 0 skipped (52 files)
- Lint: no problems (api, web); build: passes

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`members.spec.js` "lists the members owner first…") | pass |
| T2 | yes (`members.spec.js` "removes a member with an encoded uid…") | pass |
| T3 | yes (`members.spec.js` "transfers the ownership…") | pass |
| T4 | yes (`household.spec.js`, two `dropHousehold` cases) | pass |
| T5 | yes (`householdExit.spec.js`, two cases) | pass |
| T6 | yes (`MembersSettings.spec.js` "lists both members with Owner and You…") | pass |
| T7 | yes (`MembersSettings.spec.js` "removes a member after the confirmation…") | pass |
| T8 | yes (`MembersSettings.spec.js` "hands over ownership…") | pass |
| T9 | yes (`MembersSettings.spec.js` "leaves with the own uid…") | pass |
| T10 | yes (`MembersSettings.spec.js` "names the heir…") | pass |
| T11 | yes (`MembersSettings.spec.js` "disables Leave with a note…") | pass |
| T12 | yes (`SettingsView.spec.js` "shows the members of the current household before the invites") | pass |
| T13 | yes (`locales.spec.js`, existing) | pass |
| — | all other specs | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, T6, T12; E1, E2, E3 | pass |
| R2 | T2, T6, T7; E2, E3, E12 | pass |
| R3 | T3, T8; E13, E15 | pass |
| R4 | T4, T5, T9; E5, E16, E17 | pass |
| R5 | T10; E4, E7, E16 (fallback form from the plan: named only with exactly one other member) | pass |
| R6 | T11; E1, E16 | pass |
| R7 | T2, T7; E6 (404), E8 (network), E9 (network), E14 (403) | pass |
| R8 | moved to `removed-member-redirect` (plan v1 split, as the scope's fallback allows; TD-members-manage-ui-1) | not in this task |
| R9 | T13; E11 and every Romanian check | pass |

## Exploratory checks

Run as two temporary Playwright scripts through the real UI, API and emulators (deleted afterwards). Separate browser contexts per user; a second tab of the owner for the stale-page check; network failures simulated with `page.route(...).abort()`.

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Ana creates a household, opens Settings | one row with Owner and You, no row actions; Leave disabled with the note; section before Invites | "Ana Owner · Proprietar · Tu"; 0 row actions; Leave disabled; "Ești singurul membru, așa că nu poți părăsi această gospodărie."; order … notifications, members, invites … | pass |
| E2 | Bogdan and Cora join by invite; Ana reloads Settings | 3 rows, owner first; Make owner and Remove on the others, with names in `aria-label` | Ana, Bogdan, Cora; 4 buttons, e.g. "Elimină pe Cora Member" | pass |
| E3 | Bogdan opens Settings | You on his row, no row actions, Leave enabled | as expected; 0 row actions | pass |
| E4 | Ana (owner, 2 others) opens Leave, presses Enter | "longest" text; Cancel focused, so Enter cancels; nothing sent | "…Membrul care e de cel mai mult timp în gospodărie devine proprietar."; focus on "Renunță"; dialog closed, 3 rows, no DELETE | pass |
| E5 | Cora (also owns "Casa Cora") confirms Leave | plain text; `DELETE …/members/<own uid>`; Today | plain text, one DELETE, URL `/` | pass |
| E6 | Ana, list still showing Cora, removes Cora | 404 reason in the dialog, row stays | "Membrul nu a putut fi eliminat. Nu mai există. Reîncarcă pagina."; 3 rows; after reload 2 rows | pass |
| E7 | Ana (one other) opens Leave | names Bogdan | "…Bogdan Member devine proprietar." | pass |
| E8 | Remove Bogdan with the request aborted | network reason, row stays | "…Serverul nu a putut fi contactat…"; rows unchanged | pass |
| E9 | Make owner with the request aborted; reopen the dialog | network reason, roles unchanged; old error cleared | "Proprietatea nu a putut fi predată. Serverul nu a putut fi contactat…"; unchanged; 0 errors on reopen | pass |
| E10 | Settings with 3 members at 360 px and 1280 px | no horizontal scroll; 44 px buttons; actions wrap below the name at 360 px, one line on desktop | overflow 0 at both; all 5 buttons 44 px; screenshots: actions on their own line at 360 px, at the row end on desktop | pass |
| E11 | Ana switches to EN: section, Remove, Make owner and Leave dialogs | English text, no message keys | "Members · Owner · You · Make owner · Remove · Leave household"; "Remove Cora Member?…", "Make Bogdan Member the owner?…", "…Bogdan Member becomes the owner." | pass |
| E12 | Cora rejoins; Ana confirms Remove | DELETE; row gone | one DELETE, 2 rows left; Cora's reload opens Today | pass |
| E13 | Ana (RO) confirms Make owner on Bogdan | PATCH; Bogdan Owner, Ana Member, Ana's actions gone, invites show the member note | one PATCH; "Bogdan Member · Proprietar", "Ana Owner · Membru · Tu"; 0 row actions; "Doar proprietarul gospodăriei poate invita oameni." | pass |
| E14 | Ana's second tab, opened before the transfer, removes Bogdan | 403 reason, list unchanged | "Membrul nu a putut fi eliminat. Nu ai permisiunea să faci asta."; rows unchanged | pass |
| E15 | Bogdan reloads Settings | actions on Ana's row | Owner, You; transfer and remove for Ana | pass |
| E16 | Bogdan (owner, one other, no other household) confirms Leave | names Ana; onboarding; Ana sole owner | "…Ana Owner devine proprietar."; URL `/onboarding`; Ana "Proprietar · Tu", Leave disabled | pass |
| E17 | Cora owns "Casa Cora Unu" and "Casa Cora Doi", joins Ana's household, then leaves it | Today of the newest remaining household | URL `/`; after the DELETE: `GET /api/me`, then `…/QTl1…/plan/today` (Casa Cora Doi); switcher "Casa Cora Doi · Proprietar", also after a reload | pass |
| E18 | Browser console during all checks | no app errors | only "Failed to load resource" for the expected 404, 403 and aborted requests | pass |

The emulators ran in memory and stopped at the end of each run; the temporary scripts and `web/test-results/` were deleted; no running process and no changed tracked file was left.

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| Romanian wording assumes a male member: "Fă-l proprietar", "Fă-l pe Cora Member proprietar", "Îl faci pe … proprietar?", "Elimini pe Cora Member?" (seen in E2, E6, E9 for a female member). Review finding F1, accepted as debt | minor (translation) |
| No test for a failed Leave (error shown, `exitHousehold` not called). Review finding F2, accepted as debt; the behaviour itself was not hit in these checks | minor (test coverage) |

## Decision

Pass: continue with task-gitops. R8 is outside this task (TD-members-manage-ui-1, `removed-member-redirect`).
