import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";

// After the user leaves the current household: the same steps as a switch (HouseholdSwitcher).
// TODO(TD-members-manage-ui-1): also run on the API's 403 "Not a member…" (scope R8); that
// caller may already be on Today, so it adds plan.load() there and a forced replace.
export async function exitHousehold(router, householdId) {
  await useHouseholdStore().dropHousehold(householdId);
  useRoomsStore().reset();
  useChoresStore().reset();
  // The guard sends a user with no household left to onboarding.
  await router.replace({ name: "today" });
}
