---
task: web-foundation
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/2
---

# Documentation update: web-foundation

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | features: home page and dev proxy; Node requirement from `web/package.json` engines; "from web-foundation on" notes removed; `web/.env.local` moved to `auth-web-google`; web `dev` port, `build`, `lint`, `format` and test commands; web manual checks 1–3 (R3, TEST-8) | `scope.md`, `plan.md`, `test-report.md` |
| `docs/ARCHITECTURE.md` | web modules table; web flow line; D12 dev proxy, D13 vue-i18n brought forward, D14 web lint as a pure check, D15 create-vue ranges kept | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | item 2 done with the PR and its text updated; item 3 shrunk to switcher, saved choice and per-feature files; not-found page added to item 7, `web/.env.example` to item 11 | `scope.md`, `test-report.md`, `pr.md` |
| `docs/TECH_DEBT.md` | TD-web-foundation-F1 (stale proxy comment in `http.js`), open | `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-web-foundation-1 (no not-found route), KI-web-foundation-2 (dev-only `npm audit` advisories) | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/web-foundation/` in the same commit.
