import { collection, onSnapshot, query, where } from "firebase/firestore";
import { getAppDb } from "@/firebase.js";

const noop = () => {};

// Read-only listeners on a household's chores and on its completions since `since` (SEC-12).
// The first snapshot of each is the current state, so only later ones count as a change; a burst of
// changes runs onChange once, `delay` ms after the last one. onReady runs once both listeners work.
// After an error the SDK stops that listener for good; the caller decides what to stop.
export function watchHousehold({
  householdId,
  since,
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

  const unsubscribes = [
    listen(collection(db, "households", householdId, "chores")),
    listen(
      query(
        collection(db, "households", householdId, "completions"),
        where("doneAt", ">=", since),
      ),
    ),
  ];

  // Idempotent: unsubscribing twice is harmless in the SDK.
  return function stop() {
    clearTimeout(timer);
    unsubscribes.forEach((unsubscribe) => unsubscribe());
  };
}
