---
task: validation-on-blur
artifact: critique
round: 1
plan_version: 1
verdict: approved   # approved | changes-requested
---

# Plan critique: validation-on-blur, round 1

## Checklist

| Check | Result | Notes |
| --- | --- | --- |
| Every requirement in `scope.md` is covered | pass | R1-R9 map to Steps 1-2 and T1-T7; R9 holds because each opening already resets `nameError` / `errors` (verified in the three dialogs and the onboarding page) |
| One logical increment; existing behavior keeps working | pass | Save path keeps its checks; only a shared function and `@blur` are added |
| Within the increment budget (files, lines, dependencies) | pass | 4 production files, about 40 lines, no dependency; my estimate agrees |
| Testable: essential tests mapped to requirements, commands given | pass | T1-T6 new, T7 existing; `data-testid`s and `inBody` helper exist in `RoomView.spec.js`; the chore field testids are `chore-title` and `chore-minutes` |
| Concise: under about 200 lines, snippets only for critical parts | pass | about 100 lines |
| Follows `docs/standards/` (rule IDs) | pass | VUE-5 (existing keys), VUE-7 (same rule as Save and API) |
| Consistent with `docs/ARCHITECTURE.md` | pass | web only, no API or data change |
| No over-engineering | pass | one small function per form; no library, no new keys |
| Placeholders recorded, with what removes them | pass | none needed; follow-up `validation-on-blur-settings` is in the scope |
| Snippets correct and secure | pass | see suggestion 1 |
| Risks identified | pass | `@blur` forwarding and the Cancel blur are both named, with a fallback |

## Required changes

| ID | Plan section | Problem | Required change |
| --- | --- | --- | --- |
| - | - | None | - |

## Suggestions

1. The `checkField` snippet destructures `error` and never uses it, which fails the lint rule on unused variables (VUE-9), and calls `checkAll()` twice. The plan already says to store the result in a const; also drop the unused `error`: `const { [field]: _removed, ...rest } = errors.value` is no better, so write `const next = { ...errors.value }; delete next[field]; const found = checkAll()[field]; if (found) next[field] = found; errors.value = next;`.
2. `checkField` runs the full `checkForm`, so a blur on the title also evaluates the other fields; that is fine, because only the blurred field's entry is merged.
3. In T6, assert the other field errors are absent after the title blur, to back the "each alone" part of R4 in the same place.
4. The chore title has `autofocus`; the first blur after opening is the user's real first move, so T6 should focus the input before blurring it if jsdom does not fire `blur` on an unfocused input (`trigger("blur")` fires it regardless).

## Decision

approved: development can start.
