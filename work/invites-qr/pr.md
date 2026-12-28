---
task: invites-qr
artifact: pr
branch: invites-qr
base: main
updated_commit: none
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/84
---

# feat(invites): show a QR code for a new invite link

## Summary

When the owner creates an invite link in Settings, the link also appears as a QR code that someone in the room can scan, and the owner can download it as a PNG. The code is made in the browser with `qrcode` 1.5.4, so the URL never leaves the page. It is shown only once, like the link itself, and a failure to make it does not affect Copy or Share.

## Changes

- `web/package.json`, `web/package-lock.json`: new runtime dependency `qrcode` 1.5.4 (exact version).
- `web/src/components/NewInviteLink.vue`: QR code made on mount (black on white, 4-module quiet zone, about 200 px), translated `alt`, a 44 px "Download QR code" button saving `invite-qr.png`, and a `role="alert"` message when the code cannot be made.
- `web/src/i18n/locales/invites/en.json`, `ro.json`: `qrAlt`, `qrDownload`, `qrError`.
- `web/src/components/__tests__/InviteLinks.spec.js`: `qrcode` mock and tests for the code, the download and the failure case.

## How to test

```bash
npm --prefix web ci
npm --prefix web run test:unit -- --run
npm --prefix web run lint
npm --prefix web run build
```

Manual: start the emulators, the API and the web dev server, create an invite link in Settings, scan the code with a phone and tap Download QR code (both checked in round 1).

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass |

## Tech debt

- None

## Follow-ups

- None. Known low-severity gaps: the dark theme and Romanian text were not checked by eye, and the network tab was not checked by hand.
