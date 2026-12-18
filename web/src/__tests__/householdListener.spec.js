import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onSnapshot } from "firebase/firestore";
import { watchHousehold } from "../householdListener.js";

// No real Firestore (TEST-5): references are plain objects, and each onSnapshot call is recorded.
vi.mock("@/firebase.js", () => ({ getAppDb: () => "db" }));
vi.mock("firebase/firestore", () => ({
  collection: (db, ...segments) => ({ db, path: segments.join("/") }),
  where: (field, op, value) => ({ field, op, value }),
  query: (base, filter) => ({ ...base, filter }),
  onSnapshot: vi.fn(),
}));

const SINCE = new Date("2026-12-06T10:00:00Z");

describe("watchHousehold", () => {
  let listeners;
  let callbacks;

  beforeEach(() => {
    vi.useFakeTimers();
    listeners = [];
    onSnapshot.mockImplementation((target, next, error) => {
      const unsubscribe = vi.fn();
      listeners.push({ target, next, error, unsubscribe });
      return unsubscribe;
    });
    callbacks = { onChange: vi.fn(), onReady: vi.fn(), onError: vi.fn() };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.resetAllMocks();
  });

  const start = () =>
    watchHousehold({ householdId: "h1", since: SINCE, ...callbacks });
  const [chores, completions] = [0, 1].map((index) => () => listeners[index]);

  it("listens to the chores and to the completions since the day's start, and refetches once per burst after the first snapshots", () => {
    start();

    expect(listeners.map(({ target }) => target)).toEqual([
      { db: "db", path: "households/h1/chores" },
      {
        db: "db",
        path: "households/h1/completions",
        filter: { field: "doneAt", op: ">=", value: SINCE },
      },
    ]);

    chores().next();
    expect(callbacks.onReady).not.toHaveBeenCalled();
    completions().next();
    expect(callbacks.onReady).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5000);
    expect(callbacks.onChange).not.toHaveBeenCalled();

    completions().next();
    vi.advanceTimersByTime(500);
    chores().next();
    vi.advanceTimersByTime(500);
    completions().next();
    vi.advanceTimersByTime(999);
    expect(callbacks.onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callbacks.onChange).toHaveBeenCalledOnce();
    expect(callbacks.onReady).toHaveBeenCalledOnce();
  });

  it("stops both listeners and a pending refetch, and reports a listener error", () => {
    const stop = start();
    chores().next();
    completions().next();
    chores().next();

    stop();
    vi.advanceTimersByTime(5000);

    expect(chores().unsubscribe).toHaveBeenCalledOnce();
    expect(completions().unsubscribe).toHaveBeenCalledOnce();
    expect(callbacks.onChange).not.toHaveBeenCalled();

    const denied = new Error("permission-denied");
    start();
    listeners[3].error(denied);
    expect(callbacks.onError).toHaveBeenCalledExactlyOnceWith(denied);
  });

  it("with rooms, listens to the chores and to all the rooms, and refetches once per burst after the first snapshots", () => {
    watchHousehold({ householdId: "h1", rooms: true, ...callbacks });
    const [choreList, rooms] = listeners;

    expect(listeners.map(({ target }) => target)).toEqual([
      { db: "db", path: "households/h1/chores" },
      { db: "db", path: "households/h1/rooms" },
    ]);

    rooms.next();
    expect(callbacks.onReady).not.toHaveBeenCalled();
    choreList.next();
    expect(callbacks.onReady).toHaveBeenCalledOnce();

    rooms.next();
    vi.advanceTimersByTime(500);
    choreList.next();
    vi.advanceTimersByTime(999);
    expect(callbacks.onChange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callbacks.onChange).toHaveBeenCalledOnce();
  });
});
