---
task: validation-messages
artifact: scope
version: 1
status: confirmed        # draft | confirmed (only after the user confirms)
branch: validation-messages
roadmap_item: validation-messages
---

# Scope: Messages for the errors the API sends

## Goal

When a request fails, the user reads what failed and why (no network, invalid data, session expired, not allowed, not found, conflict, server error), in Romanian or English, on every page and dialog. Today each place shows one generic sentence whatever the cause. Client-side checks and 400 field errors already exist in every form (VUE-7) and stay as they are.

## Requirements

| ID | Requirement | Acceptance criterion |
| --- | --- | --- |
| R1 | A pure function maps a failed request to a reason key: status 0 → network, 400 → invalid, 401 → session, 403 → forbidden, 404 → notFound, 409 → conflict, 5xx, any other status or a non-`ApiError` → server | Given an `ApiError` of each listed status, and a plain `Error`, when the function runs, then it returns the matching key. |
| R2 | Each reason has a Romanian and an English sentence, with the same keys in both files | Given the `ro` and `en` locale files, when they are compared, then both have all seven reason keys. |
| R3 | A failed page or section load shows its own sentence followed by the reason: Rooms, Room, Today plan, room check-off chores, onboarding templates, the profile load (App), Settings | Given the rooms load answers 403, when the Rooms page renders, then it shows "could not load" and the forbidden sentence. |
| R4 | A failed write in the room and appliance form and delete dialogs shows the dialog's sentence followed by the reason | Given a room rename answers 404, when Save is clicked, then the dialog shows "could not be saved" and the not-found sentence. |
| R5 | The same for the chore form and delete dialogs | Given a chore create answers 500, when Save is clicked, then the dialog shows "could not be saved" and the server sentence. |
| R6 | The same for Today: Done and the other actions, Undo, room check-off save | Given a Done answers status 0, when it is tapped, then Today shows "could not be recorded" and the network sentence. |
| R7 | The same for onboarding create, Settings save, the language switcher's save and the profile `PUT` at sign-in | Given Settings save answers 401, when Save is clicked, then it shows "could not be saved" and the session sentence. |
| R8 | A 400 whose fields the form maps still shows only the field messages; a 400 with no mapped field shows the form's sentence and the invalid reason | Given a room create answers 400 with `fields.type`, when Save is clicked, then the dialog shows the invalid sentence under the fields. |
| R9 | Existing status-specific handling stays: a 409 on a plain room or appliance delete asks again with cascade, a 409 on a completion shows "already recorded", a 404 on a chore delete or an undo counts as done | Given a chore completion answers 409, when Done is tapped, then Today shows the "already recorded" info, not the conflict sentence. |
| R10 | The API's own `error` text is never shown (VUE-5) | Given a load answers 500 with `error: "internal secret detail"`, when the page renders, then that text is not on the page. |

## Out of scope

- Checks on blur or input: the checks keep running on Save (follow-up `validation-on-blur`).
- Signing out or redirecting on a 401: the message only (follow-up `session-expired-redirect`, closes KI-auth-web-google-4).
- API changes: error codes in the body to tell 409 causes apart; new client-side rules.
- Firebase sign-in popup errors (`auth.error.popup` / `failed`) are unchanged.

## Options considered

| Option | Pros | Cons | Decision |
| --- | --- | --- | --- |
| Shared reason added after each place's own sentence | says what failed and why; existing keys stay | two sentences per message | chosen (user, 2026-12-08) |
| A status sentence replacing the place's sentence | fewer keys | the user loses what failed | rejected |
| Keep pure `checkForm` + `error-messages` (D56 pattern) | no dependency; already in every form and tested | hand-written per form | chosen |
| VeeValidate 4.15.1 (+ Zod) | form state, built-in rules and messages | new dependency, rewrites every form, two sources of form state | rejected |
| Vuelidate (`@vuelidate/core` 2.0.3) | model-based, light | LTS only, no message handling | rejected |
| Vuetify 4.3.6 `rules` on fields | built in | merges with `error-messages` (doubled text), duplicates `checkForm` | rejected |

Sources:

- https://mihai-gheorghe.gitbook.io/tic/evaluation/individual-assignment (Stage 9: "validările din frontend, cu mesaje pentru utilizator, inclusiv pentru erorile trimise de API")
- https://npm-compare.com/vee-validate,vuelidate
- https://www.pistack.xyz/posts/2026-09-10-vue-form-validation-veevalidate-vuelidate-formkit-comparison/
- https://www.mintlify.com/vuetifyjs/vuetify/components/forms
- https://mobily-enterprises.github.io/json-rest-schema/generated/vuetify-bridge
- `npm view` on 2026-12-08: vee-validate 4.15.1, @vuelidate/core 2.0.3, vuetify 4.3.6, vue-i18n 11.4.26

## Constraints and assumptions

- `ApiError` (`web/src/api/http.js`) already carries `status` (0 = no response) and `fields` (400 only); it does not change.
- The reason sentences live in a new `web/src/i18n/locales/errors/` feature folder, which the existing glob loads.
- The API answers 401 → 404 → 403 on household routes (D44); 409 has several causes, so its sentence stays generic ("changed in the meantime or not allowed now").
- `TodayView.vue`, `RoomCheckoffDialog.vue` (TD-today-room-checkoff-F1) and `SettingsView.vue` (TD-member-settings-ui-F1) must not grow; if one would, its split from the TD entry is part of this task.

## Impact

- Code areas touched: a new pure module (e.g. `web/src/apiErrors.js`), `locales/errors/{ro,en}.json`, App, Rooms, Room, Today, Onboarding, Settings, SignIn, the room, appliance and chore form and delete dialogs, `RoomCheckoffDialog`, `LanguageSwitcher`, their tests.
- Blast radius: medium: every error state in the web app changes text; no API or data change.
- Increment budget: does not fit: about 17 production files (lines well under 300). The user chose to cover every error site in one task (2026-12-08).

## Split and placeholders

No split: the user accepted the file overrun. Checks on blur are split off as a follow-up. No placeholders are needed.

## Follow-ups

- validation-on-blur: run each form's client checks when a field loses focus, not only on Save.
- session-expired-redirect: on a 401, sign out and go to sign-in with the current page as redirect (closes KI-auth-web-google-4).

## Open questions

- None
