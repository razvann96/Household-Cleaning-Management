---
task: invites-qr
artifact: plan
version: 1
scope_version: 1
answers_critique_round: 0
---

# Plan: QR code for a new invite link

## Summary

`NewInviteLink.vue` makes a PNG data URL of its `url` prop with `qrcode` 1.5.4 when it mounts, shows it as an `<img>` under the link field and offers a Download button. A failure shows a short alert; Copy and Share are untouched. No API change.

## Context

- `web/src/components/NewInviteLink.vue`: shows the URL, Copy, Share and a `message` line; props `url`, `validUntil`.
- `web/src/components/InviteLinks.vue:154`: renders it with `:key="created.id"` under `v-if="created"`. A new link remounts the component and leaving Settings unmounts it, so R5 holds without new code; the component only needs to build the code on mount.
- `web/src/components/__tests__/InviteLinks.spec.js`: there is no spec for `NewInviteLink`; it is tested through `InviteLinks`. jsdom has no canvas, so the real `qrcode` would reject there: the spec must mock it.
- `docs/standards/vue.md` VUE-5 (all text through vue-i18n), VUE-6 (mobile-first, 44 px targets); `testing.md` TEST-3 (essential tests), TEST-5 (no real external services).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/package.json`, `web/package-lock.json` | modify | add `qrcode` 1.5.4 (exact version) |
| 2 | `web/src/components/NewInviteLink.vue` | modify | build, show, download the code; error message |
| 3 | `web/src/i18n/locales/invites/en.json` | modify | `qrAlt`, `qrDownload`, `qrError` |
| 4 | `web/src/i18n/locales/invites/ro.json` | modify | same keys in Romanian |
| 5 | `web/src/components/__tests__/InviteLinks.spec.js` | modify | mock `qrcode`; new tests T1-T3 |

## Steps

### Step 1. Dependency

`npm --prefix web install qrcode@1.5.4 --save-exact`. Check that `web/package.json` gained only this runtime dependency.

### Step 2. Texts

Under `invites.settings`, next to `share`:

| Key | en | ro |
| --- | --- | --- |
| `qrAlt` | QR code of the invite link | Codul QR al linkului de invitație |
| `qrDownload` | Download QR code | Descarcă codul QR |
| `qrError` | The QR code could not be made. The link above still works. | Codul QR nu a putut fi creat. Linkul de mai sus funcționează în continuare. |

### Step 3. Component

In `<script setup>` add `onMounted` and the import `QRCode from "qrcode"` (default import: the package is CommonJS). The code is made once on mount; `url` never changes for a given component instance because the parent keys it by link id (R5).

```js
const qr = ref(null); // PNG data URL, or null while loading or after a failure
const qrFailed = ref(false);

onMounted(async () => {
  try {
    qr.value = await QRCode.toDataURL(props.url, {
      errorCorrectionLevel: "M",
      margin: 4,
      width: 200,
      color: { dark: "#000000", light: "#FFFFFF" }, // fixed: scan contrast, not themed
    });
  } catch {
    qrFailed.value = true;
  }
});

function downloadQr() {
  const a = document.createElement("a");
  a.href = qr.value;
  a.download = "invite-qr.png";
  a.click();
}
```

Template, between the "shown once" paragraph and the button row (a `v-btn` is added to that row, after Share, with `v-if="qr"`):

```html
<img v-if="qr" :src="qr" :alt="t('invites.settings.qrAlt')" width="200" height="200"
     class="d-block mt-2" data-testid="invite-qr" />
<p v-else-if="qrFailed" role="alert" class="text-error mt-2" data-testid="invite-qr-error">
  {{ t("invites.settings.qrError") }}
</p>
```

Download button: `variant="tonal" min-height="44" data-testid="download-qr" @click="downloadQr"`. The white square and quiet zone are inside the PNG, so the image looks the same in every theme. `width` 200 gives a PNG of 200 px; the image is displayed at its natural size. No `v-html`; the data URL is only an `img` `src`.

## Interfaces and data

- UI only: `NewInviteLink` keeps its props and gains a QR image, a Download button and an error line. No API, data model or configuration change.
- New runtime dependency: `qrcode` 1.5.4 (the one allowed by the budget).

## Tests

All in `InviteLinks.spec.js`, which gets `vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn() } }))` and a `beforeEach` that makes `toDataURL` resolve `"data:image/png;base64,QR"` (the file's `vi.resetAllMocks()` runs first).

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `InviteLinks.spec.js` | after Create, `toDataURL` is called with the link URL and `{ errorCorrectionLevel: "M", margin: 4, color: { dark: "#000000", light: "#FFFFFF" } }` (`objectContaining`); the `img` has that `src` and the translated `alt`; a second Create shows a new code (second call with the new URL) | R1, R2, R3, R5 | new |
| T2 | `InviteLinks.spec.js` | Download click: spy on `HTMLAnchorElement.prototype.click`; the anchor has `download="invite-qr.png"` and the data URL as `href` | R4 | new |
| T3 | `InviteLinks.spec.js` | `toDataURL` rejects: the `invite-qr-error` text is in the DOM with `role="alert"`, no `img`, Copy enabled and the URL field still shows the link | R6 | new |
| T4 | `InviteLinks.spec.js` | existing "shows a created link once…" test and the others keep passing with the mock | R5 | existing |
| T5 | `web/src/i18n/` locale-parity test, if the project has one; otherwise the key check below | `ro` and `en` have the same keys | R7 | existing |

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix web run lint`, `npm --prefix web run build`. Manual check (no test, jsdom has no canvas): `npm --prefix web run dev` with the API, create a link in Settings, scan the code with a phone and confirm it opens the join page; download the PNG; repeat in the dark theme and in Romanian. No network request to a third party in the browser's network tab (R2).

## Placeholders and tech debt

None.

## Size

- Production code: about 45 changed lines in 3 files (component, two locale files) plus `package.json`; new runtime dependencies: `qrcode`
- Increment budget: fits

## Risks

- `qrcode` is Node-first: Vite must resolve its browser build. Mitigation: `npm run build` plus the manual scan check in the dev server; if the default import fails, fall back to `import { toDataURL } from "qrcode"`.
- Bundle size grows (about 20 kB gzipped). Accepted; the code lives in the Settings chunk only if the router already lazy-loads it, which the build output confirms.
- A very long URL needs a bigger code, so the 200 px width can become dense. The join URL is about 70 characters (version 4-5), which is scannable at 200 px with the 4-module margin.
- Decision to record by task-doc-updates: D237, "the invite QR code is made in the browser with `qrcode`, fixed black on white".

## Changes since the previous version

Not applicable (version 1).
