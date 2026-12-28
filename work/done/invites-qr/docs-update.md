---
task: invites-qr
artifact: docs-update
pr: https://github.com/razvann96/Household-Cleaning-Management/pull/84
---

# Documentation update: invites-qr

| Document | Change | Source |
| --- | --- | --- |
| `README.md` | Settings → "Invite people" row: the QR code, Download button and failure behaviour; `invites-qr` added to the task list of the row | `scope.md`, `pr.md` |
| `docs/ARCHITECTURE.md` | New D237 (QR code in the browser with `qrcode`); D178 now points to it | `scope.md`, `plan.md` |
| `docs/ROADMAP.md` | Item 85 `invites-qr` added as done with PR 84; the follow-up row removed | `scope.md`, `pr.md` |
| `docs/TECH_DEBT.md` | No change: no open debt, review F1 needed no action | `tech-debt.md`, `review.md` |
| `docs/KNOWN_ISSUES.md` | KI-invites-qr-1 and KI-invites-qr-2 | `test-report.md` |

## Proposed standards changes

- None

The task files move to `work/done/<slug>/` in the same commit.
