import { describe, expect, it } from "vitest";
import {
  clampRange,
  eventsOf,
  mineOnly,
  rangeOf,
  stepFocus,
  windowOf,
} from "@/calendarView.js";

describe("calendarView", () => {
  it("rangeOf gives the month grid's whole weeks for each first weekday, a week and a day (T1)", () => {
    // December 2026: Tuesday the 1st, Thursday the 31st.
    expect(rangeOf("month", "2026-12-15", 1)).toEqual({
      from: "2026-11-30",
      to: "2027-01-03",
    });
    expect(rangeOf("month", "2026-12-15", 0)).toEqual({
      from: "2026-11-29",
      to: "2027-01-02",
    });
    expect(rangeOf("week", "2026-12-13", 1)).toEqual({
      from: "2026-12-07",
      to: "2026-12-13",
    });
    expect(rangeOf("week", "2026-12-13", 0)).toEqual({
      from: "2026-12-13",
      to: "2026-12-19",
    });
    expect(rangeOf("day", "2026-12-13", 1)).toEqual({
      from: "2026-12-13",
      to: "2026-12-13",
    });
  });

  it("stepFocus moves by a day, a week or to the adjacent month's 1st; clampRange keeps today -364 … +729 (T2)", () => {
    expect(stepFocus("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(stepFocus("week", "2026-12-11", -1)).toBe("2026-12-04");
    expect(stepFocus("month", "2026-12-31", 1)).toBe("2027-01-01");
    expect(stepFocus("month", "2026-01-31", -1)).toBe("2025-12-01");

    const window = windowOf("2026-12-11");
    expect(window).toEqual({ min: "2025-12-12", max: "2028-12-09" });
    expect(
      clampRange({ from: "2025-11-24", to: "2026-01-04" }, window),
    ).toEqual({
      from: "2025-12-12",
      to: "2026-01-04",
    });
    expect(
      clampRange({ from: "2028-11-27", to: "2029-01-07" }, window),
    ).toEqual({
      from: "2028-11-27",
      to: "2028-12-09",
    });
  });

  it("eventsOf gives each entry its kind and colour role (T3)", () => {
    const room = { id: "k", name: "Kitchen" };
    const due = [
      { day: "2026-12-11", id: "c1", title: "Floor", room, assignee: null },
      { day: "2026-12-09", id: "c2", title: "Oven", room, overdue: true },
    ];
    const completion = (id, status) => ({
      id,
      chore: { id: `chore-${id}`, title: `Chore ${id}` },
      room,
      by: { uid: "u1", name: "Ana" },
      status,
      day: "2026-12-10",
    });
    const done = [
      completion("a", "done"),
      completion("b", "partial"),
      completion("c", "skipped"),
    ];

    const events = eventsOf({ due, done });

    expect(events.map(({ kind, color }) => [kind, color])).toEqual([
      ["due", "primary"],
      ["overdue", "error"],
      ["done", "success"],
      ["partial", "success"],
      ["skipped", "surface-variant"],
    ]);
    expect(events[0]).toMatchObject({
      id: "due-c1-2026-12-11",
      name: "Floor",
      start: "2026-12-11",
      roomId: "k",
    });
    expect(events[0].timed).toBeUndefined();
    expect(events[2]).toMatchObject({ name: "Chore a", start: "2026-12-10" });
  });

  it("mineOnly keeps my chores, the pool's and my completions (T4)", () => {
    const answer = {
      due: [
        { id: "mine", assignee: "u1" },
        { id: "pool", assignee: null },
        { id: "theirs", assignee: "u2" },
      ],
      done: [
        { id: "d1", by: { uid: "u1" } },
        { id: "d2", by: { uid: "u2" } },
      ],
    };

    const mine = mineOnly(answer, "u1");

    expect(mine.due.map(({ id }) => id)).toEqual(["mine", "pool"]);
    expect(mine.done.map(({ id }) => id)).toEqual(["d1"]);
  });
});
