---
task: romanian-plurals
artifact: plan
version: 1               # +1 for every revision
scope_version: 1
answers_critique_round: 0   # the critique round this version answers; 0 for the first version
---

# Plan: Romanian plural form with "de"

## Summary

`createAppI18n` registers a `pluralRules.ro` function that picks the plural form from `Intl.PluralRules("ro")` (CLDR one / few / other, the same source as the API digest), with the form-count convention 4 = zero | one | few | other, 3 = one | few | other. The eight Romanian plural messages gain a "de" form. English keeps vue-i18n's default rule and its texts. Closes TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3.

## Context

- `web/src/i18n/index.js`: `createAppI18n(locale)` calls `createI18n({ legacy: false, locale, fallbackLocale: "ro", messages })`; no `pluralRules` today.
- vue-i18n 11.4.25, `@intlify/core-base` `createMessageContext`: `pluralRule = options.pluralRules[locale]` when it is a function, else `pluralDefault`; it is called as `rule(choice, messages.length, pluralDefault)`; `choice` is the count passed to `t(key, count)`.
- `pluralDefault`: 2 forms → `choice === 1 ? 0 : 1`; otherwise `Math.min(|choice|, 2)`.
- `Intl.PluralRules("ro")` in Node: 0 few, 1 one, 2 few, 19 few, 20 other, 100 other, 101 few, 119 few, 120 other (checked). It never returns "zero", so the zero form needs `count === 0`.
- Romanian plural messages (all `|` in `locales/*/ro.json`, checked): 7 with 3 forms (`onboarding.rooms`, `rooms.card.appliances`, `rooms.card.chores`, `rooms.appliances.delete.message` / `.confirm`, `rooms.delete.message` / `.confirm`) and 1 with 2 forms (`rooms.card.overdue`). No other Romanian message changes meaning under the new rule.
- English counterparts: 3 forms (zero | one | other) and `card.overdue` with 1 form; untouched.
- `api/src/digest/digest.js:5`: `RO_PLURAL = new Intl.PluralRules("ro")` with `{ one, few, other: "de treburi" }`; same rule, same wording.
- Callers: `RoomsView.vue:38,101,103`, `OnboardingView.vue:140`, `RoomDeleteDialog.vue:88,109`, `ApplianceDeleteDialog.vue:92,113`; all call `t(key, count)`; no change.
- Tests: `web/src/i18n/__tests__/index.spec.js` (createAppI18n), `locales.spec.js` (same keys in ro and en; unaffected), `web/src/views/__tests__/RoomsView.spec.js` (`mountView()` uses `createAppI18n("en")`).

## Files

| # | File | Action | Purpose |
| --- | --- | --- | --- |
| 1 | `web/src/i18n/index.js` | modify | `romanianPluralRule` and `pluralRules: { ro: … }` in `createI18n` |
| 2 | `web/src/i18n/locales/rooms/ro.json` | modify | 6 messages from 3 to 4 forms, `card.overdue` from 2 to 3 forms |
| 3 | `web/src/i18n/locales/onboarding/ro.json` | modify | `onboarding.rooms` from 3 to 4 forms |
| 4 | `web/src/i18n/__tests__/index.spec.js` | modify | tests T1–T3 |
| 5 | `web/src/views/__tests__/RoomsView.spec.js` | modify | `mountView(locale = "en")`; test T4 |

## Steps

### Step 1. The Romanian plural rule

In `web/src/i18n/index.js`, add a module-level rule (pure, JS-8; one responsibility, JS-4) and pass it to `createI18n` as `pluralRules: { ro: romanianPluralRule }`. Keep it unexported: tests go through `t` with the real messages, which also checks the convention against the files. The comment states the convention, so whoever adds a Romanian plural message knows the form count to use (JS-5).

```js
const ROMANIAN_PLURAL = new Intl.PluralRules("ro");
// Form names by number of forms; any other count keeps vue-i18n's default rule.
const ROMANIAN_FORMS = {
  4: ["zero", "one", "few", "other"],
  3: ["one", "few", "other"],
};

// Romanian plural messages: "zero | one | few | other" or "one | few | other".
// "other" (20–100, 120–200…) takes "de": "20 de aparate"; CLDR, as the API digest.
function romanianPluralRule(choice, choicesLength, defaultRule) {
  const forms = ROMANIAN_FORMS[choicesLength];
  if (!forms) {
    return defaultRule(choice, choicesLength);
  }
  const count = Math.abs(choice);
  const form =
    count === 0 && forms[0] === "zero" ? "zero" : ROMANIAN_PLURAL.select(count);
  return forms.indexOf(form);
}
```

`defaultRule` is always passed when a custom rule is used (`orgPluralRule = pluralDefault`), so no fallback for `undefined` is needed.

### Step 2. Romanian messages

`web/src/i18n/locales/rooms/ro.json`, append the "other" form (the current last form becomes "few"):

| Key | New value |
| --- | --- |
| `card.appliances` | `niciun aparat \| {n} aparat \| {n} aparate \| {n} de aparate` |
| `card.chores` | `nicio treabă \| {n} treabă \| {n} treburi \| {n} de treburi` |
| `card.overdue` | `{n} întârziată \| {n} întârziate \| {n} de întârziate` |
| `appliances.delete.message` | `… \| Cele {n} treburi ale lui vor fi șterse și ele. \| Cele {n} de treburi ale lui vor fi șterse și ele.` |
| `appliances.delete.confirm` | `… \| Șterge aparatul și {n} treburi \| Șterge aparatul și {n} de treburi` |
| `delete.message` | `… \| Cele {n} treburi ale ei vor fi șterse și ele. \| Cele {n} de treburi ale ei vor fi șterse și ele.` |
| `delete.confirm` | `… \| Șterge camera și {n} treburi \| Șterge camera și {n} de treburi` |

`…` = the existing first forms, unchanged. `web/src/i18n/locales/onboarding/ro.json`: `rooms` → `nicio cameră | {n} cameră | {n} camere | {n} de camere`. English files are not touched (R5).

### Step 3. Tests

Write T1–T4 (below). In `RoomsView.spec.js`, give `mountView` a `locale = "en"` parameter passed to `createAppI18n(locale)`; existing calls stay as they are.

### Step 4. Checks

Run test, lint and build (`AGENTS.md`). `locales.spec.js` keeps passing: only values change, not keys.

## Interfaces and data

- UI: Romanian count texts on the Rooms cards, the room and appliance delete dialogs, and the onboarding templates read "20 de …" for CLDR "other" counts. No other screen changes.
- `createAppI18n(locale)`: same signature; the instance now has `pluralRules.ro`.
- Convention for future Romanian plural messages: 4 forms (zero | one | few | other) or 3 forms (one | few | other).
- No data model, configuration or dependency changes.

## Tests

| ID | File | Checks | Requirement | New / existing |
| --- | --- | --- | --- | --- |
| T1 | `web/src/i18n/__tests__/index.spec.js` | `createAppI18n("ro").global.t("rooms.card.appliances", n)` for 1, 2, 19, 20, 100, 101, 119, 120 gives "1 aparat", "2 aparate", "19 aparate", "20 de aparate", "100 de aparate", "101 aparate", "119 aparate", "120 de aparate" | R1, R3 | new |
| T2 | same | the 4-form `rooms.card.appliances` for 0 gives "niciun aparat"; the 3-form `rooms.card.overdue` for 1, 2, 20 gives "1 întârziată", "2 întârziate", "20 de întârziate" | R2, R4 | new |
| T3 | same | `createAppI18n("en").global.t` of `rooms.card.appliances` and `rooms.delete.confirm` for 0, 1, 2, 20 gives today's English texts ("no appliances", "1 appliance", "2 appliances", "20 appliances"; "Delete room", "Delete room and 1 chore", "… 2 chores", "… 20 chores") | R5 | new |
| T4 | `web/src/views/__tests__/RoomsView.spec.js` | mounted in Romanian with a room of 20 appliances and 20 overdue chores, the card reads "20 de aparate", "20 de treburi" and "20 de întârziate" | R3, R4 | new |
| — | `RoomsView.spec.js`, `RoomView.spec.js`, `OnboardingView.spec.js`, `locales.spec.js`, other specs | English texts and keys unchanged | R5 | existing |

T1 and T2 may be one `it.each` table each. Test names describe behavior (TEST-6); each test builds its own instance (TEST-4).

Commands: `npm --prefix web run test:unit -- --run`, `npm --prefix api test` (unchanged, run once), `npm --prefix api run lint && npm --prefix web run lint` (must report nothing), `npm --prefix web run build`.

## Placeholders and tech debt

None.

## Size

- Production code: about 25 changed lines in 3 files (about 17 in `index.js`, 8 message lines); new runtime dependencies: none
- Increment budget: fits

## Risks

- A future Romanian plural message with 3 forms meant as zero | one | plural would be read as one | few | other: the convention is in the comment next to the rule; T1–T2 pin it.
- `Intl.PluralRules("ro")` missing in an old browser: every browser the app targets (and jsdom on Node) has it; the API digest relies on it too.
- The custom rule is chosen by the resolved message's locale; an English text never meets it because every key exists in English (`locales.spec.js`).

## Changes since the previous version

Not applicable (version 1).
