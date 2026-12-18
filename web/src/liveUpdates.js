import { onUnmounted, ref, watch } from "vue";
import { watchHousehold } from "@/householdListener.js";
import { useAuthStore } from "@/stores/auth.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";
import { useRoomsStore } from "@/stores/rooms.js";

const HOUR = 60 * 60 * 1000;

// UTC midnight of the day key minus the largest zone offset (UTC+14): never later than the day's
// local midnight in any zone, so no completion of the plan's day is missed. The plan answer has no
// zone; a few earlier completions only add to the first snapshot.
const sinceOf = (day) => new Date(Date.parse(day) - 14 * HOUR);

// While a page shows loaded data, a change in the household runs onChange (R4–R8).
// With `day` (Today) the listeners are the chores and the day's completions, and a day is needed;
// without it (Rooms, a Room page, All chores) they are the chores and the rooms.
// status: "off" (not listening), "live" (both listeners work) or "paused" (a listener failed).
export function useLiveHousehold({ loaded, day, onChange }) {
  const household = useHouseholdStore();
  const auth = useAuthStore();
  const status = ref("off");
  const withDay = day !== undefined; // the option, not its value: Today with no day yet waits
  let stop = null;

  function stopListening() {
    stop?.();
    stop = null;
  }

  // Separate sources, each compared with Object.is: a refresh that keeps the day keeps the listeners.
  // Not immediate: every visit's load() goes through "loading" to "loaded", which starts them.
  watch(
    [
      loaded,
      () => household.currentId,
      withDay ? day : () => null,
      () => auth.user?.uid,
    ],
    ([isLoaded, householdId, dayKey, uid]) => {
      stopListening();
      status.value = "off";
      if (!isLoaded || !householdId || (withDay && !dayKey) || !uid) {
        return;
      }
      stop = watchHousehold({
        householdId,
        ...(withDay ? { since: sinceOf(dayKey) } : { rooms: true }),
        onChange,
        onReady: () => {
          status.value = "live";
        },
        // The failed listener is dead; the other one stops too, until the next load.
        onError: () => {
          status.value = "paused";
          stopListening();
        },
      });
    },
  );

  onUnmounted(stopListening);

  return { status };
}

// Today: a change fetches the plan again.
export function useLivePlan() {
  const plan = usePlanStore();
  return useLiveHousehold({
    loaded: () => plan.state === "loaded",
    day: () => plan.plan?.day,
    onChange: () => plan.refresh(),
  });
}

// Rooms, a Room page and All chores: both lists follow; a store that is not loaded ignores it.
export function useLiveLists(loaded) {
  const rooms = useRoomsStore();
  const chores = useChoresStore();
  return useLiveHousehold({
    loaded,
    onChange: () => {
      rooms.refresh();
      chores.refresh();
    },
  });
}
