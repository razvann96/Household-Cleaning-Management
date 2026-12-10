---
task: invites-ui
artifact: test-report
round: 1
tested_commit: d2e208e
verdict: pass            # pass | fail
---

# Test report: invites-ui, round 1

## Environment

- Node 24.15.0, npm 11.12.1, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage) in memory, project `demo-household-cleaning`, with `seed:catalog`; API and Vite dev server started by the Playwright config (no `.env` files); Playwright headless Chromium, `ro-RO`, Europe/Bucharest; three new emulator accounts (owner, joiner, third user)

## Automated tests

- Preconditions: review round 1 `approved` at `ce68c2d`; `git diff ce68c2d HEAD -- . ':!work'` prints nothing
- Clean install (`npm ci` in both parts) and test command: API 234 passed, 0 failed, 0 skipped (first run failed `test/households.test.js` as a whole file after about 5 s; the rerun passed 234/234; known flaky suite KI-pwa-install-2, `api/` unchanged by this task); web 292 passed, 0 failed, 0 skipped (41 files)
- Lint: no problems; build: passes

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`guard.spec.js` "sends a signed-out visitor of a join link to the sign-in page…") | pass |
| T2 | yes (`guard.spec.js` "keeps a signed-in user without a household on the join page…") | pass |
| T3 | yes (`invites.spec.js`) | pass |
| T4 | yes (`invites.spec.js`) | pass |
| T5 | yes (`invites.spec.js`) | pass |
| T6 | yes (`household.spec.js` "joins through an invite…") | pass |
| T7 | yes (`InviteLinks.spec.js`) | pass |
| T8 | yes (`InviteLinks.spec.js`) | pass |
| T9 | yes (`InviteLinks.spec.js`) | pass |
| T10 | yes (`InviteLinks.spec.js`) | pass |
| T11 | yes (`JoinView.spec.js`) | pass |
| T12 | yes (`JoinView.spec.js`) | pass |
| T13 | yes (`JoinView.spec.js`, `it.each` 410/404) | pass |
| T14 | yes (`JoinView.spec.js`) | pass |
| T15 | yes (`locales.spec.js`, existing) | pass |
| — | `SettingsView.spec.js` and all other specs | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T3, T7; E2, E4, E7 | pass |
| R2 | T3, T7; E11 | pass |
| R3 | T4, T8; E2 | pass |
| R4 | T8; E3 | pass |
| R5 | T8; E3, E4, E5 | pass |
| R6 | T5, T10; E6, E13 | pass |
| R7 | T4, T9; E7 | pass |
| R8 | T1; E9 | pass |
| R9 | T2; E9, E19 | pass |
| R10 | T11; E9 | pass |
| R11 | T6, T11; E10 | pass |
| R12 | T12; E12 | pass |
| R13 | T13, T14; E13, E14, E15, E19 | pass |
| R14 | T15; E17, E18 | pass |

## Exploratory checks

Run as a temporary Playwright script through the real UI, API and emulators (deleted afterwards). The expired and full cases were set up by patching the emulator's Firestore documents (`expiresAt` in the past; `memberIds` padded to 10).

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | New owner creates a household, opens Settings | "Invită oameni", empty line, Create link | heading, "Niciun link activ.", Create link; `navigator.share` undefined in headless Chromium | pass |
| E2 | Create link | URL `<origin>/join/<token>` shown once with expiry; list gains the row | `http://localhost:5173/join/<43-char token>`, "Valabil până 17 dec. 2026, 17:28", shown-once note; row "Creat de Ana Owner · Expiră 17 dec. 2026, 17:28" | pass |
| E3 | Copy (clipboard permission granted) | clipboard = URL, confirmation; no Share without the API | clipboard equals the URL, "Link copiat."; 0 Share buttons | pass |
| E4 | Reload; with a stubbed `navigator.share`, create a second link and Share | URL gone after reload, row stays; share called with localized text and URL | 0 shown links after reload, 1 row; share `{ title: "Invitație în gospodărie", text: "Alătură-te gospodăriei mele în Household Cleaning:", url }`; 2 rows | pass |
| E5 | Share rejected with `AbortError`, then `NotAllowedError` | abort silent; other error shows a message | no message; "Nu am putut trimite linkul." | pass |
| E6 | Revoke the older link: Renunță, then Revoke again and confirm | cancel keeps it; confirm removes it | dialog "Revoci linkul? …"; 2 rows after cancel, 1 after confirm; the newer link's shown URL stays | pass |
| E7 | Create links up to 10 active, then once more | cap message, list unchanged | "Ai deja 10 linkuri active. Revocă unul ca să creezi altul.", 10 rows | pass |
| E8 | Settings at 360 px with 10 links | no horizontal scroll, 44 px targets | overflow 0 px; 11 buttons, min 44 px high; screenshot looks right | pass |
| E9 | Second user, signed out, opens the link, signs in (new account, no household) | sign-in with redirect, then the join page, not onboarding; preview with Join | `/sign-in?redirect=/join/<token>` → `/join/<token>`; "Garsonieră · Invitat de Ana Owner · Valabil până 17 dec. 2026, 17:28 · Alătură-te" | pass |
| E10 | Join | Today of the joined household | URL `/`, Today shows the household's room; 1 POST accept | pass |
| E11 | Member opens Settings | note only | "Doar proprietarul gospodăriei poate invita oameni."; no list, no Create | pass |
| E12 | Member opens the same link again, then Open Today | already-member text, no Join; Today without a request | text shown, 0 Join; `/`; still 1 POST accept in total | pass |
| E13 | Member opens the revoked link | not-found message, no Join | "Linkul de invitație nu există sau a fost revocat."; no Join, no Retry; "Go to Today" shown (user has a household) | pass |
| E14 | Open `/join/not-a-real-token` | not-found message | same message | pass |
| E15 | Open a link whose `expiresAt` is in the past | expired message, no Join | "Această invitație a expirat."; no Join | pass |
| E16 | Owner reloads Settings after the expiry | expired link leaves the list | 9 rows, Create usable again | pass |
| E17 | Member switches to EN; Settings, revoked link, own link | English text, no message keys | "Only the household owner can invite people.", "This invite link does not exist or was revoked.", "Join a household · Invited by Ana Owner · Valid until Dec 17, 2026, 5:28 PM · You are already a member of this household. · Open Today" | pass |
| E18 | Owner switches to EN, creates a link | English section, no keys | "Invite people · Created by … · Expires Dec 17, 2026, 5:29 PM · Revoke …", no `invites.` keys | pass |
| E19 | Household padded to 10 members; a third new user opens a link, signs in, Join | join page (not onboarding), then "full", no Join | preview with Join; "Gospodăria este plină.", stays on `/join/…`, no Join, no "Go to Today" (no household) | pass |
| E20 | Browser console during all checks | no app errors | only the browser's "Failed to load resource" lines for the expected 409, 404 and 410 answers; the dev server log also shows two transient "Could not reach Cloud Firestore backend" lines from the client SDK at startup | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The API suite failed `test/households.test.js` as a whole file once and passed 234/234 on the rerun: the flaky run already recorded as KI-pwa-install-2 (no API change here) | minor (test reliability) |

## Decision

Pass: continue with task-gitops.
