---
task: household-switcher
artifact: test-report
round: 1
tested_commit: 72f80bf
verdict: pass            # pass | fail
---

# Test report: household-switcher, round 1

## Environment

- Node.js 24.15.0, OpenJDK 21.0.13, Windows 11 Pro; Firebase emulators (Firestore, Auth, Storage, project `demo-household-cleaning`, in memory, no import or export) with `run seed:catalog` and `run seed`; API and Vite dev server with `api/.env` and `web/.env.local` copied from the examples (deleted afterwards); Chromium through the Playwright MCP browser

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build: succeeded; lint: no problems
- Test command: API 243 passed, 0 failed, 0 skipped; web 364 passed (49 files), 0 failed, 0 skipped

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 | yes (`households.test.js`, R1) | pass |
| T2 | yes (`households.test.js`, R2) | pass |
| T3 | yes (`me.test.js`, R3) | pass |
| T4 | yes (`me.test.js`, R4) | pass |
| T5 | yes (`digest-run.test.js`, R5) | pass |
| T6 | yes (`households-write.test.js`, R6) | pass |
| T7 | yes (`household.spec.js`) | pass |
| T8 | yes (`HouseholdSwitcher.spec.js`, R7) | pass |
| T9 | yes (`HouseholdSwitcher.spec.js`, from Rooms) | pass |
| T10 | yes (`HouseholdSwitcher.spec.js`, on Today) | pass |
| T11 | yes (`HouseholdSwitcher.spec.js`, R9) | pass |
| T12 | yes (`JoinView.spec.js`, modified) | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T1, E1, E3 | pass |
| R2 | T2, E9, E11 | pass |
| R3 | T3, E4–E8 | pass |
| R4 | T4, T7, E10 | pass |
| R5 | T5 (the digest needs VAPID keys and a push subscription; not run by hand) | pass |
| R6 | T6, E3 (join), E19 | pass |
| R7 | T8, E12, E13 | pass |
| R8 | T9, T10, E13–E15, E17 | pass |
| R9 | T11, E16 | pass |
| R10 | T12, E18 | pass |
| R11 | `locales.spec.js`, E15, E16 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | `GET /api/households` as `demo-apartment-1` (one household) | 200, one entry with name and role | 200 `[{ id: "demo-apartment", name: "Apartament demo", role: "owner" }]`; `GET /me` has `currentHouseholdId: "demo-apartment"` | pass |
| E2 | `GET /api/households` without a token / with `Bearer garbage` | 401 | 401 `Authentication required` / 401 `Invalid or expired token` | pass |
| E3 | Owner `demo-studio-1` creates an invite, `demo-apartment-1` accepts, then lists | 200, both households in profile order; the joined one becomes current | accept 200; list: Apartament demo (owner), Garsonieră demo (member); `currentHouseholdId: "demo-studio"` | pass |
| E4 | `PATCH /me` `{ currentHouseholdId: "demo-apartment" }` | 200, GET returns it | 200, GET returns `demo-apartment` | pass |
| E5 | PATCH with `42`, `null`, `"../users/x"`, `""` | 400 before any read | 400 `fields.currentHouseholdId: "Give the ID of one of your households"` for all four | pass |
| E6 | PATCH an unknown ID, alone and with `locale: "en"` | 403, nothing written | 403 `Not a member of this household`; locale stays `ro`, current stays `demo-apartment` | pass |
| E7 | `demo-apartment-2` (one household, member) lists and PATCHes `demo-studio` | 200 one entry; 403 | 200 `[Apartament demo · member]`; 403 | pass |
| E8 | PATCH `{}` | 400 naming the new field | 400 `Give timeBudget, locale, digestTime, away, quietHours, theme or currentHouseholdId` | pass |
| E9 | In the emulator, profile `householdIds` `[demo-apartment, ghost-household, demo-studio]`, then list | 200 without the ghost ID | 200, two entries in order | pass |
| E10 | Same profile with stored `currentHouseholdId: "gone-household"`, `GET /me` | the last ID | `demo-studio` | pass |
| E11 | `demo-studio-1`'s profile also lists `demo-apartment` (not in its `memberIds`), then list | 200 without `demo-apartment` | 200 `[Garsonieră demo · owner]` | pass |
| E12 | Browser (1280 px), signed in as a one-household demo member, then as `demo-apartment-1` | no select for one household; a "Gospodărie" select for two | none for one; for two: "Apartament demo · Proprietar" shown, options "Apartament demo · Proprietar", "Garsonieră demo · Membru" | pass |
| E13 | On Rooms (7 rooms), pick Garsonieră demo | PATCH, Today of the studio, Rooms then lists 4 rooms | `PATCH /api/me {"currentHouseholdId":"demo-studio"}`, `/`, `GET .../demo-studio/plan/today`, Rooms lists 4 | pass |
| E14 | Reload after E13; later on Today pick the other household and reload | the choice stays; Today reloads the plan | stays "Garsonieră demo"; on Today: PATCH then `GET .../demo-studio/plan/today`, the studio's plan (Dezinfectează toaleta, Spală pe jos) after the reload | pass |
| E15 | Switch the language to EN | label and roles translated | "Household", "Apartament demo · Owner", "Garsonieră demo · Member" | pass |
| E16 | `PATCH /me` answers 500 (route stub), on Rooms pick the other household | A stays selected, stays on Rooms, translated error | stays "Apartament demo · Owner", `/rooms`, 7 rooms; EN "Could not switch the household. The server had a problem. Try again later."; RO "Nu am putut schimba gospodăria. Serverul a avut o problemă. Încearcă din nou mai târziu." | pass |
| E17 | 360 × 740 px (VUE-6, manual check from the plan): the app-bar row, then a pick | the select fits, 44 px targets, no horizontal scroll | select 321 × 48 px in a second app-bar row (bar 112 px); Sign out 92 × 44, RO/EN 44 × 44; no horizontal scroll; a pick works | pass |
| E18 | Current = Apartament demo; open the studio invite link (already a member) and press Open Today | accept, then PATCH, Today of the studio | "You are already a member of this household." and Open Today; `POST .../accept`, `PATCH /me {"currentHouseholdId":"demo-studio"}`, `GET .../demo-studio/plan/today`; select shows Garsonieră demo | pass |
| E19 | Onboarding: create "Test switcher home" (Studio template), then reload | the new household is current, also after a reload | "Test switcher home · Owner" after create and after the reload; three options listed | pass |

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| `PATCH /me` accepts as current a household that is in the profile's `householdIds` but no longer lists the caller in `memberIds` (E11: 200); every household read still answers 403, and the list hides it. Only reachable once `members-manage-api` removes members (plan Risks); that task must unlink both fields | low |
| Two tabs switching at once: last write wins; each tab shows its own choice until a reload (plan Risks) | low |
| At 360 px the phone app bar is 112 px high for members of two or more households (56 px bar + 56 px switcher row) | low |

## Decision

Pass: every test passes and every acceptance criterion is met. Continue with task-gitops.
