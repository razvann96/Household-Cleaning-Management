---
task: no-inline-styles
artifact: pr
branch: no-inline-styles
base: main
updated_commit: none     # HEAD after updating the branch from the base branch, if it was updated
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/65
---

# refactor(web): a shared plain-list class instead of inline styles

## Summary

The six unstyled lists in the web app use one shared CSS class, `.plain-list`, instead of `style="list-style: none"` plus `pa-0`. The web lint now rejects any new static inline style (`vue/no-static-inline-styles`). The lists look exactly as before.

## Changes

- `web/src/styles/utilities.css` (new): `.plain-list { list-style: none; padding: 0 }`, unlayered, so it wins over Vuetify's layered rules without `!important`; imported once in `web/src/main.js`, after the Vuetify plugin.
- `RoomCheckoffDialog.vue`, `RoomChores.vue`, `ChoresView.vue`, `HistoryView.vue`, `TodayView.vue` (two lists): `class="plain-list"` (with `mb-4` kept in the check-off dialog), no `style` attribute and no `pa-0`.
- `web/eslint.config.js`: `"vue/no-static-inline-styles": "error"` in the last block, `app/project-rules`, so oxlint and prettier configs cannot switch it off; `:style` bindings stay allowed.
- Size: 8 code files, +13 / -10 lines; no new dependency.

## How to test

```bash
npm --prefix api ci && npm --prefix web ci
npm --prefix api test && npm --prefix web run test:unit -- --run
npm --prefix web run build
npm --prefix api run lint && npm --prefix web run lint
npm --prefix web run test:e2e
```

Manual checks:

- `grep -rn 'style="' web/src` prints nothing; the built `web/dist/assets/index-*.css` contains `.plain-list`.
- In `web/` (Git Bash): `printf '<template><p style="color: red">x</p></template>\n' | npx eslint --stdin --stdin-filename src/Probe.vue` reports `vue/no-static-inline-styles` as an error; a `:style` binding gives no error.
- With the emulators and seed data, open Today, the room check-off dialog, Chores, History and a room page at 360px and desktop width: every list has no bullets, no left indent and no horizontal scroll, as on `main`.

## Quality gates

| Gate | Task file | Result |
| --- | --- | --- |
| Plan critique | `critique.md`, round 1 | approved |
| Code review | `review.md`, round 1 | approved |
| Tests | `test-report.md`, round 1 | pass (API 257, web 434, e2e 1) |

## Tech debt

- None

## Follow-ups

- None

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01KuBRnyWtfbmtBrf4LeQHCk
