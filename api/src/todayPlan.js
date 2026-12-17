import { addDays, dayKey, dueState, startOfDay } from "./dates.js";
import { freshnessOf } from "./freshness.js";
import { buildPlan } from "./plan.js";

// The chore as the chores list returns it. new Date(null) is the epoch, so a never-due chore
// needs its own guard. `now` is a Date: dueState formats it in the household's zone.
export function withDue(chore, now, timezone) {
  return {
    ...chore,
    due:
      chore.nextDueAt === null
        ? null
        : dueState(new Date(chore.nextDueAt), now, timezone),
  };
}

// A member's plan for the household's today at the instant `at`, for the Today route and the daily
// digest, so both compute the same plan. A member without a profile gets the default budget.
export async function loadTodayPlan({
  householdStore,
  userStore,
  householdId,
  timezone,
  uid,
  at,
}) {
  const day = dayKey(at, timezone);
  // Up to the next local midnight, not +24 h, because of summer-time days.
  const [chores, completions, profile] = await Promise.all([
    householdStore.listChores(householdId),
    householdStore.listCompletionsBetween(
      householdId,
      startOfDay(day, timezone),
      startOfDay(addDays(day, 1), timezone),
    ),
    userStore.getProfile(uid),
  ]);
  const dated = chores.map((chore) => withDue(chore, at, timezone));
  // The other members whose due chores could reach the caller; a second read only when there are any.
  const others = [
    ...new Set(
      dated
        .filter(
          ({ due, assignee }) =>
            (due === "overdue" || due === "today") &&
            (assignee ?? null) !== null &&
            assignee !== uid,
        )
        .map(({ assignee }) => assignee),
    ),
  ];
  const othersAway =
    others.length > 0 ? await userStore.getAwayPeriods(others) : {};
  return {
    ...buildPlan({
      chores: dated,
      completions,
      uid,
      timeBudget: profile?.timeBudget,
      today: day,
      timezone,
      absences: {
        ...othersAway,
        ...(profile?.away && { [uid]: profile.away }),
      },
    }),
    // Over every chore of the household, not only the caller's plan: the same home score as Rooms.
    freshness: freshnessOf(dated),
  };
}
