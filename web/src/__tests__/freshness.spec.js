import { describe, expect, it } from "vitest";
import { freshnessOf, levelOf, scoreOfDue } from "@/freshness.js";

describe("freshness", () => {
  it("scoreOfDue gives 1, 0.5 and 0 by due state and null for an unscheduled chore", () => {
    expect(["upcoming", "today", "overdue"].map(scoreOfDue)).toEqual([
      1, 0.5, 0,
    ]);
    expect(scoreOfDue(null)).toBeNull();
    expect(scoreOfDue(undefined)).toBeNull();
  });

  it("freshnessOf weights each chore by its importance, 2 when missing", () => {
    expect(
      freshnessOf([
        { due: "overdue", importance: 3 },
        { due: "upcoming", importance: 1 },
      ]),
    ).toEqual({ percent: 25, level: "attention" });
    expect(
      freshnessOf([{ due: "overdue" }, { due: "upcoming", importance: 1 }]),
    ).toEqual({ percent: 33, level: "attention" });
  });

  it("freshnessOf gives no score without a scheduled chore", () => {
    expect(freshnessOf([{ due: null }, { due: null, importance: 3 }])).toBe(
      null,
    );
    expect(freshnessOf([])).toBeNull();
  });

  it("levelOf splits at 80 and 50, and freshnessOf takes the level of its rounded %", () => {
    expect([80, 79, 50, 49].map(levelOf)).toEqual([
      "fresh",
      "okay",
      "okay",
      "attention",
    ]);
    expect(
      freshnessOf([
        { due: "overdue", importance: 2 },
        { due: "upcoming", importance: 2 },
        { due: "upcoming", importance: 2 },
      ]),
    ).toEqual({ percent: 67, level: "okay" });
  });
});
