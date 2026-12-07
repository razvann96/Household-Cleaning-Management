import { describe, expect, it } from "vitest";
import {
  defaultTicks,
  parseMinutes,
  roomBody,
  roomNotice,
  roomsOf,
} from "@/roomCheckoff.js";

const KITCHEN = { id: "k", name: "Kitchen" };
const BATHROOM = { id: "b", name: "Bathroom" };

describe("roomCheckoff", () => {
  it("lists each room that has chores once, sorted by name", () => {
    const chores = [
      { id: "c1", room: KITCHEN },
      { id: "c2", room: BATHROOM },
      { id: "c3", room: KITCHEN },
    ];

    expect(roomsOf(chores)).toEqual([BATHROOM, KITCHEN]);
  });

  it("ticks only the overdue and today chores, as done", () => {
    const chores = [
      { id: "a", due: "overdue" },
      { id: "b", due: "today" },
      { id: "c", due: "upcoming" },
      { id: "d", due: null },
    ];

    expect(defaultTicks(chores)).toEqual({ a: "done", b: "done" });
  });

  it("sends only the ticked chores, and the minutes only when given and something is done", () => {
    const ticks = { a: "done", b: "skipped" };
    const chores = [
      { id: "a", status: "done" },
      { id: "b", status: "skipped" },
    ];

    expect(roomBody(ticks, 45)).toEqual({ chores, minutes: 45 });
    expect(roomBody(ticks, undefined)).toEqual({ chores });
    expect(roomBody({ b: "skipped" }, 45)).toEqual({
      chores: [{ id: "b", status: "skipped" }],
    });
  });

  it("accepts an empty field or a whole number up to 600 minutes, and nothing else", () => {
    expect(parseMinutes("")).toEqual({});
    expect(parseMinutes(" 45 ")).toEqual({ value: 45 });
    for (const text of ["601", "2.5", "1e2", "-1", "abc"]) {
      expect(parseMinutes(text)).toEqual({ error: true });
    }
  });

  it("counts done and skipped from the completions and the already recorded from `skipped`", () => {
    const completions = ["done", "done", "done", "skipped"].map((status) => ({
      status,
    }));

    expect(roomNotice(KITCHEN, { completions, skipped: ["x"] })).toEqual({
      key: "today.room.noticeAlready",
      params: { room: "Kitchen", done: 3, skipped: 1, already: 1 },
    });
    expect(roomNotice(KITCHEN, { completions, skipped: [] }).key).toBe(
      "today.room.notice",
    );
  });
});
