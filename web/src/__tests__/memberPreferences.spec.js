import { describe, expect, it } from "vitest";
import {
  DAYS,
  ERROR,
  checkForm,
  setAvailable,
  toBody,
  toForm,
} from "@/memberPreferences.js";

const BUDGET = { sun: 0, mon: 45, tue: 30, wed: 30, thu: 30, fri: 30, sat: 90 };

describe("memberPreferences", () => {
  it("toForm without a budget gives seven available days from Monday with 30 minutes and 08:00; a 0-minute day is off", () => {
    const empty = toForm({ locale: "ro" });

    expect(Object.keys(empty.days)).toEqual(DAYS);
    expect(DAYS[0]).toBe("mon");
    for (const day of DAYS) {
      expect(empty.days[day]).toEqual({ available: true, minutes: "30" });
    }
    expect(empty.digestTime).toBe("08:00");

    const stored = toForm({ timeBudget: BUDGET, digestTime: "07:30" });
    expect(stored.days.sun).toEqual({ available: false, minutes: "0" });
    expect(stored.days.mon).toEqual({ available: true, minutes: "45" });
    expect(stored.digestTime).toBe("07:30");
  });

  it("setAvailable turns a day off with 0 minutes, and on with 30 or the minutes it kept", () => {
    expect(setAvailable({ available: true, minutes: "45" }, false)).toEqual({
      available: false,
      minutes: "0",
    });
    expect(setAvailable({ available: false, minutes: "0" }, true)).toEqual({
      available: true,
      minutes: "30",
    });
    expect(setAvailable({ available: false, minutes: "45" }, true)).toEqual({
      available: true,
      minutes: "45",
    });
  });

  it("checkForm flags 700 minutes on that day and a 7:30 digest time", () => {
    const form = toForm({ timeBudget: BUDGET });
    expect(checkForm(form)).toEqual({});

    form.days.tue = { available: true, minutes: "700" };
    form.digestTime = "7:30";

    expect(checkForm(form)).toEqual({
      tue: ERROR.minutes,
      digestTime: ERROR.digestTime,
    });
  });

  it("toBody sends all seven API keys from Sunday as numbers, 0 for a day that is off, and the digest time", () => {
    const form = toForm({});
    form.days.sun = setAvailable(form.days.sun, false);
    form.days.sat = { available: true, minutes: "90" };
    form.digestTime = "07:30";

    const body = toBody(form);

    expect(Object.keys(body.timeBudget)).toEqual([
      "sun",
      "mon",
      "tue",
      "wed",
      "thu",
      "fri",
      "sat",
    ]);
    expect(body).toEqual({
      timeBudget: {
        sun: 0,
        mon: 30,
        tue: 30,
        wed: 30,
        thu: 30,
        fri: 30,
        sat: 90,
      },
      digestTime: "07:30",
    });
  });
});
