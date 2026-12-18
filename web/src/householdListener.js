import { collection, onSnapshot, query, where } from "firebase/firestore";
import { getAppDb } from "@/firebase.js";

const noop = () => {};

// Read-only listeners on a household's chores and on a second collection (SEC-12): its completions
// since `since` (Today), or with `rooms` its rooms (Rooms, a Room page, All chores).
// The first snapshot of each is the current state, so only later ones count as a change; a burst of
// changes runs onChange once, `delay` ms after the last one. onReady runs once both listeners work.
// After an error the SDK stops that listener for good; the caller decides what to stop.
export function watchHousehold({
  householdId,
  since,
  rooms = false,
  onChange,
  onReady = noop,
  onError,
  delay = 1000,
}) {
  const db = getAppDb();
  let timer = null;
  let waiting = 2; // first snapshots still to come

  function ready() {
    waiting -= 1;
    if (waiting === 0) {
      onReady();
    }
  }

  function listen(target) {
    let first = true;
    return onSnapshot(
      target,
      () => {
        if (first) {
          first = false;
          return ready();
        }
        clearTimeout(timer);
        timer = setTimeout(onChange, delay);
      },
      (error) => onError(error),
    );
  }

  const other = rooms
    ? collection(db, "households", householdId, "rooms")
    : query(
        collection(db, "households", householdId, "completions"),
        where("doneAt", ">=", since),
      );
  const unsubscribes = [
    listen(collection(db, "households", householdId, "chores")),
    listen(other),
  ];

  // Idempotent: unsubscribing twice is harmless in the SDK.
  return function stop() {
    clearTimeout(timer);
    unsubscribes.forEach((unsubscribe) => unsubscribe());
  };
}
