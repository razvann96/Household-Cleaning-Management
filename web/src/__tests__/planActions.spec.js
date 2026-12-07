import { describe, expect, it } from "vitest";
import { completionBody, noticeOf, postponeRange } from "@/planActions.js";

const DAY = "2026-12-07";

describe("planActions", () => {
  it("builds the completion body of each action from the plan's day", () => {
    expect(completionBody("done", DAY)).toEqual({ status: "done" });
    expect(completionBody("partial", DAY)).toEqual({ status: "partial" });
    expect(completionBody("skipped", DAY)).toEqual({ status: "skipped" });
    expect(completionBody("postponed", DAY, "2026-12-10")).toEqual({
      status: "postponed",
      until: "2026-12-10",
    });
    expect(completionBody("yesterday", DAY)).toEqual({
      status: "done",
      on: "2026-12-06",
    });
  });

  it("limits a postpone to tomorrow … 30 days ahead, across the end of the year", () => {
    expect(postponeRange("2026-12-31")).toEqual({
      min: "2027-01-01",
      max: "2027-01-30",
    });
  });

  it("names the day only in a postpone notice, and formats none without one", () => {
    expect(noticeOf("skipped", undefined, "en")).toEqual({
      key: "today.notice.skipped",
      params: {},
    });
    expect(noticeOf("postponed", "2026-12-10", "en")).toEqual({
      key: "today.notice.postponed",
      params: { day: "Thu, Dec 10" },
    });
  });
});
