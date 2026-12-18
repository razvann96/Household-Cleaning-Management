import { describe, expect, it } from "vitest";
import {
  backBody,
  checkRange,
  inSpread,
  rangeBody,
  toDate,
  toDayKey,
} from "@/awayPeriod.js";
import { addDays } from "@/days.js";

const TODAY = "2026-12-10";
const dates = (from, to) => [toDate(from), toDate(to)];

describe("awayPeriod", () => {
  it("turns a day key into the picker's local Date and back without shifting the day", () => {
    expect(toDayKey(toDate("2026-03-29"))).toBe("2026-03-29");
    // The picker's end of a range is the end of that day.
    expect(toDayKey(new Date(2026, 11, 31, 23, 59, 59, 999))).toBe(
      "2026-12-31",
    );
  });

  it("checks a range with the API's rules: not empty, at most 90 days, not ended, at most 365 days ahead", () => {
    const err = (key) => `away.settings.errors.${key}`;

    expect(checkRange([], TODAY)).toBe(err("incomplete"));
    expect(checkRange([toDate(TODAY)], TODAY)).toBeNull();
    expect(checkRange(dates(TODAY, addDays(TODAY, 89)), TODAY)).toBeNull();
    expect(checkRange(dates(TODAY, addDays(TODAY, 90)), TODAY)).toBe(
      err("tooLong"),
    );
    expect(checkRange(dates("2026-12-01", "2026-12-08"), TODAY)).toBe(
      err("ended"),
    );
    expect(checkRange(dates("2026-12-01", "2026-12-09"), TODAY)).toBeNull();
    const far = addDays(TODAY, 366);
    expect(checkRange(dates(far, addDays(far, 2)), TODAY)).toBe(err("tooFar"));
  });

  it("sends the first and last day of the range, whatever the model holds between them", () => {
    const range = [
      toDate("2026-12-14"),
      toDate("2026-12-12"),
      toDate("2026-12-13"),
    ];

    expect(rangeBody(range)).toEqual({
      away: { from: "2026-12-12", to: "2026-12-14" },
    });
  });

  it("sends one picked day as a period that starts and ends on that day", () => {
    expect(rangeBody([toDate("2026-12-12")])).toEqual({
      away: { from: "2026-12-12", to: "2026-12-12" },
    });
  });

  it("ends the period yesterday on I'm back, and clears it when nothing is left to keep", () => {
    const started = { from: "2026-12-07", to: "2026-12-20" };
    expect(backBody(started, TODAY, TODAY)).toEqual({
      away: { from: "2026-12-07", to: "2026-12-09" },
    });

    expect(backBody({ from: TODAY, to: "2026-12-20" }, TODAY, TODAY)).toEqual({
      away: null,
    });
    // The household is a day behind UTC: its yesterday is before the API's limit (D135).
    expect(backBody(started, "2026-12-09", TODAY)).toEqual({ away: null });
  });

  it("is in the return spread from the day after the period up to the last day with held chores", () => {
    const week = { from: "2026-12-01", to: "2026-12-09" };

    expect(inSpread(week, TODAY)).toBe(true);
    expect(inSpread(week, addDays(week.to, 6))).toBe(true);
    expect(inSpread(week, addDays(week.to, 7))).toBe(false);
    expect(inSpread({ from: "2026-11-25", to: "2026-11-30" }, TODAY)).toBe(
      false,
    );
    expect(inSpread({ from: "2026-12-20", to: "2026-12-24" }, TODAY)).toBe(
      false,
    );
    // A two-day period spreads over two days.
    expect(
      inSpread({ from: "2026-12-08", to: "2026-12-09" }, "2026-12-11"),
    ).toBe(false);
  });
});
