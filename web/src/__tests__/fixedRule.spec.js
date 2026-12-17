import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/i18n";
import {
  buildRule,
  daysInMonth,
  defaultFixed,
  fixedRuleText,
  parseFixedRule,
} from "@/fixedRule.js";

describe("fixedRule", () => {
  it("parseFixedRule reads the weekly and monthly shapes in canonical form and buildRule writes them back", () => {
    expect(parseFixedRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TH,MO")).toEqual({
      mode: "weekly",
      weekdays: ["MO", "TH"],
      interval: 2,
    });
    const once = parseFixedRule("FREQ=WEEKLY;INTERVAL=1;BYDAY=MO");
    expect(once).toEqual({
      mode: "weekly",
      weekdays: ["MO"],
      interval: 1,
    });
    const last = parseFixedRule("FREQ=MONTHLY;BYMONTHDAY=-1");
    expect(last).toEqual({
      mode: "monthly",
      monthlyKind: "day",
      interval: 1,
      monthDay: -1,
    });

    expect(
      buildRule({ mode: "weekly", weekdays: ["TH", "MO"], interval: 2 }),
    ).toBe("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH");
    expect(buildRule(once)).toBe("FREQ=WEEKLY;BYDAY=MO");
    expect(buildRule(last)).toBe("FREQ=MONTHLY;BYMONTHDAY=-1");
  });

  it("parseFixedRule reads the monthly nth weekday and intervals up to 12, and buildRule writes them in canonical form", () => {
    expect(parseFixedRule("FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3")).toEqual({
      mode: "monthly",
      monthlyKind: "weekday",
      interval: 3,
      ordinal: 2,
      weekday: "TU",
    });
    for (const [rule, canonical] of [
      [
        "FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3",
        "FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU",
      ],
      ["FREQ=MONTHLY;BYDAY=-1FR", "FREQ=MONTHLY;BYDAY=-1FR"],
      ["FREQ=MONTHLY;INTERVAL=1;BYDAY=4SU", "FREQ=MONTHLY;BYDAY=4SU"],
      [
        "FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1",
        "FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=1",
      ],
      [
        "FREQ=MONTHLY;INTERVAL=12;BYMONTHDAY=-1",
        "FREQ=MONTHLY;INTERVAL=12;BYMONTHDAY=-1",
      ],
    ]) {
      expect(buildRule(parseFixedRule(rule))).toBe(canonical);
    }
  });

  it("parseFixedRule reads one day of one month every 1 or 2 years, and buildRule writes it in canonical form", () => {
    const yearly = parseFixedRule(
      "FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15",
    );
    expect(yearly).toEqual({
      mode: "yearly",
      interval: 2,
      yearMonth: 3,
      yearDay: 15,
    });
    expect(buildRule(yearly)).toBe(
      "FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15",
    );
    expect(
      buildRule(
        parseFixedRule("FREQ=YEARLY;BYMONTHDAY=15;BYMONTH=3;INTERVAL=1"),
      ),
    ).toBe("FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15");
  });

  it("defaultFixed starts every shape from today: the weekday, the day and its week of the month", () => {
    // 2026-12-14 is a Monday in the second week; 2026-12-29 a Tuesday after day 28.
    expect(defaultFixed("2026-12-14")).toMatchObject({
      weekdays: ["MO"],
      monthDay: 14,
      monthlyKind: "day",
      ordinal: 2,
      weekday: "MO",
    });
    expect(defaultFixed("2026-12-29")).toMatchObject({
      ordinal: -1,
      weekday: "TU",
    });
    expect(defaultFixed("2026-12-15")).toMatchObject({
      yearMonth: 12,
      yearDay: 15,
    });
    // No 29 February in the yearly shape: the 28th.
    expect(defaultFixed("2028-02-29")).toMatchObject({
      yearMonth: 2,
      yearDay: 28,
    });
    expect(daysInMonth(4)).toBe(30);
    expect(daysInMonth(2)).toBe(28);
    expect(defaultFixed()).toMatchObject({
      monthDay: 1,
      ordinal: 1,
      weekday: "MO",
    });
  });

  it("parseFixedRule refuses every other rule, so the form keeps it read-only", () => {
    for (const rule of [
      "FREQ=MONTHLY;BYDAY=FR,1FR",
      "FREQ=MONTHLY;BYDAY=FR",
      "FREQ=MONTHLY;BYDAY=5FR",
      "FREQ=MONTHLY;BYDAY=2TU;BYMONTHDAY=1",
      "FREQ=MONTHLY;INTERVAL=13;BYMONTHDAY=1",
      "FREQ=MONTHLY;BYDAY=FR;BYSETPOS=1",
      "FREQ=MONTHLY;BYMONTH=1;BYMONTHDAY=1",
      "FREQ=YEARLY;BYMONTHDAY=1",
      "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=29",
      "FREQ=YEARLY;BYMONTH=4;BYMONTHDAY=31",
      "FREQ=YEARLY;BYMONTH=3,6;BYMONTHDAY=1",
      "FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=1,15",
      "FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=-1",
      "FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
      "FREQ=YEARLY;INTERVAL=3;BYMONTH=3;BYMONTHDAY=1",
      "FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=1;BYSETPOS=1",
      "FREQ=WEEKLY;BYMONTH=1;BYDAY=MO",
      "FREQ=WEEKLY;INTERVAL=5;BYDAY=MO",
      "FREQ=MONTHLY;BYMONTHDAY=1,15",
      "FREQ=MONTHLY;BYMONTHDAY=-2",
      "FREQ=WEEKLY;BYDAY=MO,MO",
      undefined,
    ]) {
      expect(parseFixedRule(rule)).toBeNull();
    }
  });

  it("fixedRuleText formats weekly, monthly and yearly rules in English and Romanian, and null for another rule", () => {
    const text = (rule, locale) =>
      fixedRuleText(rule, locale, createAppI18n(locale).global.t);

    expect(text("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH", "en")).toBe(
      "Every 2 weeks on Monday and Thursday",
    );
    expect(text("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH", "ro")).toBe(
      "La 2 săptămâni: luni și joi",
    );
    expect(text("FREQ=WEEKLY;BYDAY=FR", "en")).toBe("Every week on Friday");
    expect(text("FREQ=MONTHLY;BYMONTHDAY=15", "ro")).toBe("Lunar, în ziua 15");
    expect(text("FREQ=MONTHLY;BYMONTHDAY=-1", "en")).toBe(
      "Monthly on the last day",
    );
    expect(text("FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU", "en")).toBe(
      "Every 3 months on the second Tuesday",
    );
    expect(text("FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU", "ro")).toBe(
      "La 3 luni, în a doua marți",
    );
    expect(text("FREQ=MONTHLY;BYDAY=-1FR", "en")).toBe(
      "Monthly on the last Friday",
    );
    expect(text("FREQ=MONTHLY;BYDAY=-1FR", "ro")).toBe(
      "Lunar, în ultima vineri",
    );
    expect(text("FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=1", "en")).toBe(
      "Every 2 months on day 1",
    );
    expect(text("FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=-1", "ro")).toBe(
      "La 2 luni, în ultima zi",
    );
    expect(text("FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15", "en")).toBe(
      "Every 2 years on March 15",
    );
    expect(text("FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15", "ro")).toBe(
      "La 2 ani, pe 15 martie",
    );
    expect(text("FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=1", "en")).toBe(
      "Every year on December 1",
    );
    expect(text("FREQ=MONTHLY;BYDAY=FR,1FR", "en")).toBeNull();
  });
});
