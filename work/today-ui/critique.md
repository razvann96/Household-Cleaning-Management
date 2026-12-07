---
task: today-ui
artifact: critique
round: 2
plan_version: 2
verdict: approved   # approved | changes-requested
---

# Plan critique: today-ui, round 2

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1–R11 each map to a step and a test (T1–T12) |
| One logical increment; existing behavior keeps working | pass | `App.spec.js` `/` heading test holds: TodayView renders `BasePage` with `pages.today.title` in every state |
| Within the increment budget (files, lines, dependencies) | pass (tight) | own estimate unchanged from round 1 minus `keep` and `closable`: ~290 code lines, ~330 with the JSON; 6 production files; no dependency |
| Testable: essential tests mapped to requirements, commands given | pass | store tests now limited to what the page cannot show (TEST-3) |
| Concise: under about 200 lines, snippets only for critical parts | pass | 206 lines, about the limit |
| Follows `docs/standards/` (rule IDs) | pass | C2 resolved (VUE-5, VUE-6) |
| Consistent with `docs/ARCHITECTURE.md` | pass | server stays the only ranker and packer (D80–D82) |
| No over-engineering | pass | |
| Placeholders recorded, with what removes them | pass | none new; TD-web-layout-shell-1 narrowed to History |
| Snippets correct and secure | pass | verified: `http.js` exports `ApiError`, `get`, `post`, `del`; `chores.js` pattern as described; `VExpansionPanelText` is lazy (`useLazy`); router `today` uses `placeholder` with `titleKey`; locales loaded by glob, so the new `today` folder needs no registration |
| Risks identified | pass | |

## Previous required changes

| ID | Status | Check |
| --- | --- | --- |
| C1 | resolved | `keep` filter removed. Traces: A done → refresh GET1 in flight → B tapped → GET1 answers with B: B stays, disabled; B's POST fails: B stays (R7, R9). B succeeds before GET1 answers: `drop(B)` + `refresh()` bumps `latest`, GET1 discarded. Undo's refresh overtaken by a later Done's refresh: the newer GET starts after the DELETE, so it holds the restored chore. T4 covers the first trace |
| C2 | resolved | `v-alert` not `closable`; the message clears at the next Done or Undo |

## Required changes

None.

## Suggestions

- `errorStatus` is set by `load` but the page never reads it; keep it only if it stays for parity with `chores.js`, otherwise drop it.

## Decision

approved: development can start.
