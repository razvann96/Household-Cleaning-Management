---
task: invites-qr
artifact: test-report
round: 1
tested_commit: 6d70e15
verdict: pass
---

# Test report: invites-qr, round 1

## Environment

- Node v24.15.0, Windows 11 Pro, Firebase emulators (Firestore, Auth, Storage, project `demo-household-cleaning`), API on 3000, Vite dev server on 5173, desktop Chromium-based browser and a phone camera for the scan.
- `git diff 1272647 HEAD -- . ':!work'` printed nothing: no code changed after the reviewed commit.

## Automated tests

- Clean install (`npm --prefix web ci`), build, test and lint: build built; 537 passed, 0 failed, 0 skipped (62 files); lint (oxlint, eslint, prettier) reported nothing.

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes | pass |
| T2 | yes | pass |
| T3 | yes | pass |
| T4 | yes | pass |
| T5 (`locales.spec.js` parity) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1 | pass |
| R2 | T1, E1 (the production bundle's Settings chunk contains `toDataURL`; no network request is made by the call) | pass |
| R3 | T1 (options `#000000`, `#FFFFFF`, margin 4), E2 (PNG is 200 x 200) | pass |
| R4 | T2, E3 | pass |
| R5 | T1 (second Create gives a new code), T4 | pass |
| R6 | T3 | pass |
| R7 | T5, existing key parity | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Created an invite link in Settings (emulators, dev server); scanned the QR code with a phone camera | The code is shown under the link and decodes to the link URL | The user reported that the code scans | pass |
| E2 | Real `qrcode` 1.5.4 `toDataURL` with the plan's options, in Node | PNG data URL, 200 px wide | `data:image/png;base64,...`, 200 x 200 | pass |
| E3 | Tapped Download QR code | A PNG file `invite-qr.png` is saved | The user reported that the download works | pass |
| E4 | `npm --prefix web run build`, search the output | `qrcode` is bundled and only in the Settings chunk | `toDataURL` and `invite-qr.png` appear only in `SettingsView-*.js` | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| The dark theme and the Romanian text were not checked by eye in this round; the dark-theme criterion rests on the fixed options in T1 and the texts on the parity test. The failure message (R6) was only checked by T3 | low |
| The no-third-party-request check in the browser's network tab was not done by hand; R2 rests on the code and T1 | low |

## Decision

pass: continue with task-gitops.
