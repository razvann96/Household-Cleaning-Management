---
task: onboarding-tick-list
artifact: test-report
round: 1
tested_commit: 5bd888c
verdict: pass
---

# Test report: onboarding-tick-list, round 1

## Environment

- Node v24.15.0, Windows 11, JDK 21; Firestore, Auth and Storage emulators (demo project, in memory); API and Vite dev server started by Playwright; headless Chromium via a temporary spec (deleted afterwards).
- `git diff a9c36b0 HEAD -- . ':!work'` is empty: no code changed after the reviewed commit.

## Automated tests

- Clean install (`npm ci` in `api/` and `web/`), build, lint: build success, lint no problems.
- `npm --prefix web run test:unit -- --run`: 563 passed, 0 failed, 0 skipped (64 files). The API is unchanged, so its tests were not rerun (plan).

| Plan test | Exists | Result |
| --- | --- | --- |
| T1 to T3 (`onboardingTree.spec.js`) | yes | pass |
| T4 to T6 (`OnboardingTickList.spec.js`) | yes | pass |
| T7 to T11 (`OnboardingView.spec.js`) | yes | pass |
| T12 (existing specs, edited `get` mock) | yes | pass |

## Acceptance criteria

| Requirement | Verified by | Result |
| --- | --- | --- |
| R1 | T4, E1 | pass |
| R2 | T1, E1 (`kitchen--kitchen-wipe-counters`) | pass |
| R3 | T2, T7, E1, E3, E4 | pass |
| R4 | T8, E6, E8 | pass |
| R5 | T3, T7, E1, E3, E4 | pass |
| R6 | T6, T9, E5 | pass |
| R7 | T10, E6 | pass |
| R8 | T5, T8, E8 | pass |
| R9 | T11, E9 | pass |

## Exploratory checks

| ID | Action | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| E1 | Sign in, pick house, open Customise, untick Kitchen, Create | 11 rooms ticked (125 checkboxes), "11 camere, 85 de treburi"; after unticking: 10 rooms, 68 chores; body `exclude: { rooms: ["kitchen"] }`; 10 rooms created | exactly that | pass |
| E3 | Expand Kitchen, untick two single chores, Create | count 83 chores; body has only those two chore IDs | `chores: ["kitchen--kitchen-wipe-counters","kitchen--kitchen-wipe-cabinets"]`, count 83 | pass |
| E4 | Untick every direct child of Kitchen (4 chores and 8 appliances) in the real `classic` treeview | room shows unticked, is excluded as a room | room input unchecked, `exclude: { rooms: ["kitchen"] }`, 10 rooms created | pass |
| E5 | Untick all rooms | Create disabled, hint visible, header "nicio cameră, nicio treabă" | as expected | pass |
| E6 | Untick all, pick studio, pick house again, Create | studio "4 camere, 32 de treburi", Create enabled; house reloaded all ticked; body without `exclude` | as expected | pass |
| E7 | Same flow, language Romanian | plural forms and names in Romanian | "11 camere, 85 de treburi", "Bucătărie" | pass |
| E8 | Template route answers 500, open panel, then restore the route and press Retry | translated error with reason and Retry; Retry loads the tree; Create without `exclude` | "Camerele și treburile nu au putut fi încărcate. Se creează toată locuința. Serverul a avut o problemă. …" with "Încearcă din nou"; after Retry the tree loads; body without `exclude` | pass |
| E9 | UI in English; `POST /api/households` answered 400 `fields.exclude` | general create error, no navigation | "The household could not be created. Some of the data is not valid…", stays on `/onboarding`; English strings "Customise", "11 rooms, 85 chores", "Bedroom 2" | pass |

The developer's open item (real `classic` values) is covered by E3 and E4. Not checked by hand: unticking a whole appliance in the browser (only by unit test T2 and as part of E4's appliance clicks).

## Failures

| ID | Description | Steps to reproduce | Severity |
| --- | --- | --- | --- |
| None | | | |

## Known issues to record

| Description | Severity |
| --- | --- |
| None | |

## Decision

pass: continue with task-gitops.
