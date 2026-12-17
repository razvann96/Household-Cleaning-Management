// Room and home freshness: a 0–100 % score from the chores' due states, weighted by importance.
// api/src/freshness.js mirrors it for the today plan's home score: change both together (D223).

const DUE_SCORES = { upcoming: 1, today: 0.5, overdue: 0 };

// 1, 0.5 or 0 by due state; null for an unscheduled chore, which does not count (R1, R3).
export const scoreOfDue = (due) =>
  Object.hasOwn(DUE_SCORES, due ?? "") ? DUE_SCORES[due] : null;

export const levelOf = (percent) =>
  percent >= 80 ? "fresh" : percent >= 50 ? "okay" : "attention";

// Importance-weighted average (1–3, missing → 2) of the scheduled chores; null when none is scheduled (R2, R3).
// The level comes from the rounded %, so a card never reads "80 % · Okay".
export function freshnessOf(chores) {
  let total = 0;
  let weights = 0;
  for (const chore of chores) {
    const score = scoreOfDue(chore.due);
    if (score !== null) {
      const weight = chore.importance ?? 2;
      total += score * weight;
      weights += weight;
    }
  }
  if (weights === 0) {
    return null;
  }
  const percent = Math.round((100 * total) / weights);
  return { percent, level: levelOf(percent) };
}
