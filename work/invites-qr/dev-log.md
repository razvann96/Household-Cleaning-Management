---
task: invites-qr
artifact: dev-log
plan_version: 1
round: 1
status: done
---

# Development log: invites-qr

## Increment 1: plan step "1. Dependency"

- Commit: `2e9a4c3` chore(web): add qrcode dependency
- Changes: `web/package.json`, `web/package-lock.json`: `qrcode` 1.5.4
- Decisions: `--save-exact` (no caret), as the plan says; the other dependencies use caret ranges (critique suggestion)
- Tests: none
- Review focus: `package.json` gained only this runtime dependency
- Deviation from the plan: none

## Increment 2: plan step "2. Texts"

- Commit: `5072290` feat(invites): add QR code texts in en and ro
- Changes: `en.json`, `ro.json` (invites): `qrAlt`, `qrDownload`, `qrError`
- Decisions: none
- Tests: existing `locales.spec.js` parity test
- Review focus: Romanian wording
- Deviation from the plan: none

## Increment 3: plan step "3. Component"

- Commit: `fef8b71` feat(invites): show a QR code for a new invite link
- Changes: `NewInviteLink.vue`: QR made on mount, `img`, error line, Download button; `InviteLinks.spec.js`: `qrcode` mock, T1-T3
- Decisions: the download test reads the anchor from `click.mock.contexts`
- Tests: T1 (call options, `src`, `alt`, second Create gives a new code with a different id/URL), T2 (download anchor), T3 (failure: alert, no img/download, URL and Copy still work); existing tests pass with the mock
- Review focus: `catch {}` hides the error detail on purpose; data URL only used as `img` `src`
- Deviation from the plan: none

## Commands

| Command | Result |
| --- | --- |
| test: `npm --prefix web run test:unit -- --run` | 537 passed, 0 failed |
| lint: `npm --prefix web run lint` | no problems |
| build: `npm --prefix web run build` | built |

## Notes for testing

- Manual check from the plan: dev server plus API, create a link in Settings, scan the code with a phone, download the PNG, repeat in the dark theme and in Romanian, no third-party requests in the network tab.
