---
task: onboarding-ui
artifact: critique
round: 1
plan_version: 1
verdict: approved
---

# Plan critique: onboarding-ui, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R10 map to steps 2–8 and T1–T14. R11 (README) goes to task-doc-updates, which owns README (AGENTS.md); `.env.example` is in step 8. |
| One logical increment; existing behavior keeps working | pass | Every `config.js` mock is listed for change (`App.spec`, `rooms.spec`, `chores.spec`, `RoomsView.spec`, `RoomView.spec`, `SignInView.spec`), `config.spec.js` goes with its module. `App.spec` builds its router without the guard, so its existing tests see the household store `idle` and keep their behavior. The two guard tests that reach a protected page get a `/me` mock (T7). |
| Within the increment budget (files, lines, dependencies) | pass | 9 code files, about 290 lines; locale files and `.env.example` count as data, as in `rooms-chores-views`. No new dependency. The plan names its fallback if the view grows. |
| Testable: essential tests mapped to requirements, commands given | pass | One success test per requirement; error tests for R4, R6, R9 as the scope asks. Commands and manual checks given. |
| Concise: under about 200 lines, snippets only for critical parts | pass | 212 lines with frontmatter; snippets only for the store load, guard, retry and submit. |
| Follows `docs/standards/` (rule IDs) | pass | VUE-1, 2, 3, 4, 5, 6, 7; TEST-5, 7 (each changed test names its requirement). |
| Consistent with `docs/ARCHITECTURE.md` | pass | Keeps D51 (one exported guard); retires D34 and the `config.js` row, which task-doc-updates rewrites. |
| No over-engineering | pass | No stepper, no switcher, no new route; templates stay local state (VUE-2). |
| Placeholders recorded, with what removes them | pass | None in code; the follow-ups are named. TD-rooms-chores-views-1 is resolved. |
| Snippets correct and secure | pass | `force: true` exists in the installed Vue Router 5.6.1 (`dist/vue-router.cjs:3011`). `load()` catches every failure, so the guard never aborts a navigation. The client check matches `checkName` (`api/src/validation/households.js:26`, trim, 1–60). `catalog.templates.{studio,apartment,house}` exist. No `error.message` shown. |
| Risks identified | pass | Extra `/me` per uid, hidden older household, `Intl` zone. |

## Required changes

None.

## Suggestions

- Step 6: a `v-card` with `tag="button"` puts `v-card-title` (a `div`) inside a `<button>`, which HTML does not allow. A `v-card` with `@click`, `role="button"`, `tabindex` and `:aria-pressed`, or a `v-item-group`, avoids it. Check with the keyboard either way.
- Step 6: define `MAX_NAME_LENGTH = 60` in the view, with a comment pointing to `checkName`.
- Step 2: `ensureLoaded(uidB)` while a load for `uidA` is pending returns A's promise. A fast account switch is unlikely and stores outlive sign-out anyway (KI-auth-web-google-3); a one-line comment is enough.
- Step 5: give the retry button `:loading` while `household.state === "loading"`, so a double click sends one request (the shared promise already prevents two).

## Decision

Approved: development can start.
