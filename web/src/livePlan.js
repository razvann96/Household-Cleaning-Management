import { onUnmounted, ref, watch } from "vue";
import { watchHousehold } from "@/householdListener.js";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";

const HOUR = 60 * 60 * 1000;

// UTC midnight of the day key minus the largest zone offset (UTC+14): never later than the day's
// local midnight in any zone, so no completion of the plan's day is missed. The plan answer has no
// zone; a few earlier completions only add to the first snapshot.
const sinceOf = (day) => new Date(Date.parse(day) - 14 * HOUR);

// While Today shows a loaded plan, a change in the household fetches the plan again (R5, R6).
// status: "off" (not listening), "live" (both listeners work) or "paused" (a listener failed).
export function useLivePlan() {
  const plan = usePlanStore();
  const household = useHouseholdStore();
  const auth = useAuthStore();
  const status = ref("off");
  let stop = null;

  function stopListening() {
    stop?.();
    stop = null;
  }

  // Separate sources, each compared with Object.is: a refresh that keeps the day keeps the listeners.
  // Not immediate: every visit's load() goes through "loading" to "loaded", which starts them.
  watch(
    [
      () => plan.state === "loaded",
      () => household.currentId,
      () => plan.plan?.day,
      () => auth.user?.uid,
    ],
    ([loaded, householdId, day, uid]) => {
      stopListening();
      status.value = "off";
      if (!loaded || !householdId || !day || !uid) {
        return;
      }
      stop = watchHousehold({
        householdId,
        since: sinceOf(day),
        onChange: () => plan.refresh(),
        onReady: () => {
          status.value = "live";
        },
        // The failed listener is dead; the other one stops too, until the next load (R8).
        onError: () => {
          status.value = "paused";
          stopListening();
        },
      });
    },
  );

  onUnmounted(stopListening); // R7

  return { status };
}
