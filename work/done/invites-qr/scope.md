---
task: invites-qr
artifact: scope
version: 1
status: confirmed
branch: invites-qr
roadmap_item: invites-qr
---

# Scope: QR code for a new invite link

## Goal

When the owner creates an invite link in Settings, the new link also appears as a QR code that someone in the room can scan, and the owner can download it as a PNG. Before, the link could only be copied or shared as text.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | `NewInviteLink` shows the new link's URL as a QR code under the link field | Given a new link was created, when the Settings section renders it, then an image encoding exactly that URL is shown with a translated `alt` text |
| R2 | The code is made in the browser by `qrcode` 1.5.4 (PNG data URL, error correction M); the URL never leaves the page | Given the component, when it mounts, then `QRCode.toDataURL` is called with the link's URL and no network request is made |
| R3 | Fixed contrast in every palette and mode: dark modules on a white square with a 4-module quiet zone, shown at about 200 px | Given the dark theme, when the code renders, then the options are `color.dark` `#000000`, `color.light` `#FFFFFF` and `margin` 4 |
| R4 | A "Download QR code" button (44 px) saves the PNG as `invite-qr.png` | Given the code is shown, when the owner taps Download, then an anchor with `download="invite-qr.png"` and the data URL is clicked |
| R5 | The code lives and dies with the link: shown only once (D178), gone when the link is replaced or Settings is left | Given a new link, when the owner creates another or reloads Settings, then the first code is no longer shown |
| R6 | If the code cannot be made, the link, Copy and Share keep working and a short translated message replaces the code | Given `toDataURL` rejects, when the component mounts, then the message is in a `role="alert"` and Copy is still enabled |
| R7 | New texts in Romanian and English (`invites` feature file): alt text, Download, error | Given each language, when the block renders, then no key is shown raw |

## Out of scope

- QR codes for links already created (the API returns the token only at create, D126; the list shows no URL).
- Printing, a QR code on the join page, a scanner in the app.
- Styled or logo-in-the-middle codes, other formats (SVG).
- Any API change.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| `qrcode` 1.5.4 | Widely used; PNG data URL for the download | 3 transitive dependencies (`pngjs`, `yargs`, `dijkstrajs`); Node-first | chosen (the user's choice) |
| `uqr` 0.1.3 | Zero dependencies; tiny | No PNG, the download would need own canvas code | rejected |
| Own encoder | No dependency | Large, error-prone | rejected |

Sources:

- https://www.npmjs.com/package/qrcode
- https://github.com/unjs/uqr
- `work/done/invites-ui/scope.md` (the split that created this follow-up), D127, D178 in `docs/ARCHITECTURE.md`

## Constraints and assumptions

- Web only, in `web/`. Adds one runtime dependency, `qrcode` 1.5.4 (within the budget of one).
- The image is a data URL set as `<img src>`, so there is no `v-html`.
- Scan contrast is fixed on purpose, not themed (D173 colours do not apply to the code).
- Vitest runs in jsdom, which has no canvas: tests mock `qrcode`.
- A new decision (D233 or the next free number) is recorded in `docs/ARCHITECTURE.md` by the later phases; this phase does not write it.

## Impact

- Code areas touched: `web/src/components/NewInviteLink.vue`, `web/src/i18n/locales/invites/{en,ro}.json`, `web/package.json` and its lock file, the component's spec.
- Blast radius: low; one component that only renders after a link is created.
- Increment budget: fits (well under 300 production lines and 10 files, one new dependency).

## Split and placeholders

None needed.

## Follow-ups

- None new.

## Open questions

- None
