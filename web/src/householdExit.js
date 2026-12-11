import { onApiError } from "@/api/http.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";
import { useRoomsStore } from "@/stores/rooms.js";

// The API's text for a user outside the household (api/src/routes/households.js).
export const NOT_MEMBER = "Not a member of this household";
let exiting = null; // the running removal exit: concurrent 403s join it (R6)

// After the user leaves the current household: the same steps as a switch (HouseholdSwitcher).
export async function exitHousehold(router, householdId) {
  const onToday = router.currentRoute.value.name === "today";
  const household = useHouseholdStore();
  await household.dropHousehold(householdId);
  useRoomsStore().reset();
  useChoresStore().reset();
  // force: the guard runs even from Today and sends a user with no household left to onboarding.
  await router.replace({ name: "today", force: true });
  // A forced replace keeps TodayView mounted, so its own load does not run again (R7).
  if (
    onToday &&
    router.currentRoute.value.name === "today" &&
    household.currentId
  ) {
    await usePlanStore().load(); // never rejects
  }
}

// The user was removed from the current household: one exit and one notice at a time (R1–R3, R6).
export function exitRemoved(router, householdId) {
  exiting ??= (async () => {
    useHouseholdStore().showRemovedNotice();
    await exitHousehold(router, householdId);
  })().finally(() => {
    exiting = null;
  });
  return exiting;
}

// Only the membership 403 for the current household: a role 403 or another household's 403
// (PATCH /me included, path "/me") keeps the page's own error (R5). Returns the unsubscribe.
export function watchRemoval(router) {
  return onApiError((error, path) => {
    const id = useHouseholdStore().currentId;
    const base = `/households/${id}`;
    const forCurrent = path === base || path.startsWith(`${base}/`);
    if (
      id &&
      error.status === 403 &&
      error.message === NOT_MEMBER &&
      forCurrent
    ) {
      exitRemoved(router, id).catch(() => {}); // never rejects in practice; no unhandled rejection
    }
  });
}
