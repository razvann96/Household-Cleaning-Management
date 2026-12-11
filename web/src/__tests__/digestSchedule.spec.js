import { describe, expect, it } from "vitest";
import {
  ERROR,
  HINT,
  checkSchedule,
  digestHint,
  scheduleBody,
  scheduleFieldErrors,
  toScheduleForm,
} from "@/digestSchedule.js";

const form = (changes) => ({
  digestTime: "08:00",
  quiet: true,
  from: "22:00",
  to: "07:00",
  ...changes,
});

describe("digestSchedule", () => {
  it("toScheduleForm gives 08:00 and quiet hours off with 22:00–07:00 kept for an empty profile, and the saved values otherwise", () => {
    expect(toScheduleForm({ locale: "ro" })).toEqual({
      digestTime: "08:00",
      quiet: false,
      from: "22:00",
      to: "07:00",
    });
    expect(
      toScheduleForm({
        digestTime: "07:30",
        quietHours: { from: "23:00", to: "06:00" },
      }),
    ).toEqual({ digestTime: "07:30", quiet: true, from: "23:00", to: "06:00" });
  });

  it("checkSchedule flags a 7:30 digest time, a bad From and From equal to To, and ignores From/To while quiet hours are off", () => {
    expect(checkSchedule(form())).toEqual({});
    expect(checkSchedule(form({ digestTime: "7:30", from: "" }))).toEqual({
      digestTime: ERROR.time,
      from: ERROR.time,
    });
    expect(checkSchedule(form({ from: "06:00", to: "06:00" }))).toEqual({
      quietHours: ERROR.same,
    });
    expect(
      checkSchedule(form({ quiet: false, from: "", to: "25:00" })),
    ).toEqual({});
  });

  it("scheduleBody sends From/To while on and null while off; scheduleFieldErrors maps the API's two fields only", () => {
    expect(scheduleBody(form())).toEqual({
      digestTime: "08:00",
      quietHours: { from: "22:00", to: "07:00" },
    });
    expect(scheduleBody(form({ quiet: false }))).toEqual({
      digestTime: "08:00",
      quietHours: null,
    });
    expect(
      scheduleFieldErrors({ digestTime: "bad", quietHours: "bad" }),
    ).toEqual({ digestTime: ERROR.time, quietHours: ERROR.quietHours });
    expect(scheduleFieldErrors({ timeBudget: "bad" })).toBeNull();
    expect(scheduleFieldErrors(undefined)).toBeNull();
  });

  it("digestHint follows the API's rule: held back to To, never sent in the evening part past midnight, From inclusive and To exclusive", () => {
    expect(digestHint(form({ from: "22:00", to: "09:00" }))).toEqual({
      key: HINT.later,
      time: "09:00",
    });
    expect(digestHint(form({ digestTime: "23:00" }))).toEqual({
      key: HINT.never,
    });
    expect(digestHint(form({ digestTime: "07:00" }))).toBeNull();
    expect(
      digestHint(form({ digestTime: "22:00", from: "22:00", to: "23:00" })),
    ).toEqual({ key: HINT.later, time: "23:00" });
    expect(digestHint(form({ quiet: false, digestTime: "23:00" }))).toBeNull();
  });
});
