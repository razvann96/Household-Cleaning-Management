---
task: ui-ux-polish
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/48
---

# Documentation update: ui-ux-polish

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | new Icons feature row (built-in icons, content icons, need indicator); `BasePage`/`BaseState` row gains the icon and the 48 px state icons; manual check 27 | `scope.md`, `pr.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | `vuetify.js` row (`mdi-svg` set), new `web/src/icons.js` row, `svgIcon.js` note; D32 and D108 annotated; new D170 (`mdi-svg` default set), D171 (`@mdi/js` through `icons.js`), D172 (need indicator) | `plan.md`, `scope.md` |
| `docs/ROADMAP.md` | item 48 done with PR 48, description narrowed to what shipped; follow-up `ui-gestures` | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-ui-ux-polish-F1, F2, F3 (review findings accepted as debt); `tech-debt.md` had none | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-today-room-checkoff-1 closed; KI-ui-ux-polish-1 (long room name clipped), KI-ui-ux-polish-2 (bullet before the chore icon on the Room page) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/ui-ux-polish/` in the same commit.
