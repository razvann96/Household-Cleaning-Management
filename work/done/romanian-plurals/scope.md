---
task: romanian-plurals
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: romanian-plurals
roadmap_item: new
---

# Scope: Romanian plural form with "de"

## Goal

Romanian counts read correctly everywhere the web app pluralizes: "20 de aparate", "20 de întârziate", "Cele 25 de treburi…", while "3 aparate" and "101 aparate" stay as they are. Closes TD-rooms-chores-views-F2 and TD-ui-ux-polish-F3.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A Romanian plural rule picks the form from `Intl.PluralRules("ro")` (one / few / other), the same source as the API digest | Given locale `ro`, when a plural message is formatted for 1, 2, 19, 20, 100, 101, 119, 120, then it uses one, few, few, other, other, few, few, other |
| R2 | Message convention keyed on the number of forms: 4 = zero \| one \| few \| other, 3 = one \| few \| other; any other count keeps vue-i18n's default rule | Given a 4-form message and the count 0, when it is formatted, then the zero form is shown |
| R3 | The seven 3-form messages (`onboarding.rooms`, `rooms.card.appliances`, `rooms.card.chores`, `rooms.appliances.delete.message` / `.confirm`, `rooms.delete.message` / `.confirm`) become 4-form, with "de" in the other form | Given 20 appliances in a room, when the Rooms page is shown in Romanian, then the card reads "20 de aparate" |
| R4 | `rooms.card.overdue` (2 forms; never formatted for 0) becomes 3-form | Given 20 overdue chores in a room, when the Rooms page is shown in Romanian, then the card reads "20 de întârziate" |
| R5 | English is unchanged | Given locale `en`, when the same messages are formatted for 0, 1, 2, 20, then the text equals today's text |

## Out of scope

- Messages without noun agreement: `{n} min`, `{n} azi`, `Efort {n}/3`, the Today summary, the uptime line.
- The API digest (already correct, `api/src/digest/digest.js:5`).
- English and any other locale; upgrading vue-i18n.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Custom `pluralRules.ro` over `Intl.PluralRules("ro")` | built in, CLDR-correct (101–119 stay "few"), matches the API, no dependency | the form-count convention must be followed by every Romanian plural message | chosen |
| Hand-written rule (`n >= 20` or modulo) | no Intl | easy to get wrong (101 → "101 de" would be wrong); duplicates CLDR | rejected |
| ICU MessageFormat (`intl-messageformat`) | standard plural syntax | new runtime dependency, a second message syntax | rejected |
| Upgrade to vue-i18n 12 (uses `Intl.PluralRules` itself) | no custom rule | major upgrade with breaking changes, beyond this increment | rejected |

Sources:

- https://vue-i18n.intlify.dev/guide/essentials/pluralization
- https://1e85aad3.vue-i18n-next.pages.dev/guide/migration/breaking12
- https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules

## Constraints and assumptions

- Installed vue-i18n 11.4.25 has only `pluralDefault` (singular | plural, or zero | singular | plural); a rule set through `createI18n({ pluralRules })` gets `(choice, choicesLength, orgRule)` and is chosen by the message's locale (`@intlify/core-base` `createMessageContext`).
- The debts say "20 and more"; the correct rule is CLDR's "other": 20–100, 120–200…, not 101–119.
- Every English message exists, so a Romanian rule never formats an English text.

## Impact

- Code areas touched: `web/src/i18n/index.js`, `web/src/i18n/locales/rooms/ro.json`, `web/src/i18n/locales/onboarding/ro.json`; specs that may assert these texts: `web/src/views/__tests__/RoomView.spec.js`, `web/src/components/__tests__/AccountDataSettings.spec.js`.
- Blast radius: low; Romanian count texts only, English is unchanged.
- Increment budget: fits (1 JS file of about 20 lines plus 2 locale files, no dependency).

## Split and placeholders

Not needed.

## Follow-ups

- None

## Open questions

- None
