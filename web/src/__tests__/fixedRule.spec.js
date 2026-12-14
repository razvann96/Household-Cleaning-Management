import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/i18n";
import { buildRule, fixedRuleText, parseFixedRule } from "@/fixedRule.js";

describe("fixedRule", () => {
  it("parseFixedRule reads the weekly and monthly shapes in canonical form and buildRule writes them back", () => {
    expect(parseFixedRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TH,MO")).toEqual({
      mode: "weekly",
      weekdays: ["MO", "TH"],
      interval: 2,
      monthDay: null,
    });
    const once = parseFixedRule("FREQ=WEEKLY;INTERVAL=1;BYDAY=MO");
    expect(once).toEqual({
      mode: "weekly",
      weekdays: ["MO"],
      interval: 1,
      monthDay: null,
    });
    const last = parseFixedRule("FREQ=MONTHLY;BYMONTHDAY=-1");
    expect(last).toEqual({
      mode: "monthly",
      weekdays: [],
      interval: 1,
      monthDay: -1,
    });

    expect(
      buildRule({ mode: "weekly", weekdays: ["TH", "MO"], interval: 2 }),
    ).toBe("FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH");
    expect(buildRule(once)).toBe("FREQ=WEEKLY;BYDAY=MO");
    expect(buildRule(last)).toBe("FREQ=MONTHLY;BYMONTHDAY=-1");
  });

  it("parseFixedRule refuses every other rule, so the form keeps it read-only", () => {
    for (const rule of [
      "FREQ=MONTHLY;BYDAY=1FR",
      "FREQ=MONTHLY;BYDAY=FR;BYSETPOS=1",
      "FREQ=YEARLY;BYMONTHDAY=1",
      "FREQ=WEEKLY;INTERVAL=5;BYDAY=MO",
      "FREQ=MONTHLY;INTERVAL=2;BYMONTHDAY=1",
      "FREQ=MONTHLY;BYMONTHDAY=1,15",
      "FREQ=MONTHLY;BYMONTHDAY=-2",
      "FREQ=WEEKLY;BYDAY=MO,MO",
      undefined,
    ]) {
      expect(parseFixedRule(rule)).toBeNull();
    }
  });

  it("fixedRuleText formats weekly and monthly rules in English and Romanian, and null for another rule", () => {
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
    expect(text("FREQ=MONTHLY;BYDAY=1FR", "en")).toBeNull();
  });
});
