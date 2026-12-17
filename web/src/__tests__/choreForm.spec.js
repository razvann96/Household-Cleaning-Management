import { describe, expect, it } from "vitest";
import {
  ERROR,
  apiFieldErrors,
  checkForm,
  choreChanges,
  newChoreBody,
  toForm,
} from "@/choreForm.js";
import { addDays, todayIn } from "@/days.js";

const MEMBERS = { u1: { name: "Ana", role: "owner" } };
const CHORE = {
  id: "c1",
  title: "Wipe the hob",
  room: { id: "a", name: "Kitchen" },
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 15,
  assignee: null,
};
const withRule = (rule) => ({ ...CHORE, recurrence: { type: "fixed", rule } });

describe("choreForm", () => {
  it("checkForm gives the title, days and minutes errors for empty, 0 and 241, and refuses an unknown assignee", () => {
    const valid = { ...toForm(null), title: "Wipe", assignee: "u1" };

    expect(checkForm(valid, MEMBERS)).toEqual({});
    expect(checkForm({ ...valid, title: "  " }, MEMBERS)).toEqual({
      title: ERROR.title,
    });
    expect(checkForm({ ...valid, everyDays: "0" }, MEMBERS)).toEqual({
      everyDays: ERROR.everyDays,
    });
    expect(checkForm({ ...valid, minutes: "241" }, MEMBERS)).toEqual({
      minutes: ERROR.minutes,
    });
    expect(checkForm({ ...valid, minutes: "" }, MEMBERS)).toEqual({
      minutes: ERROR.minutes,
    });
    expect(checkForm({ ...valid, assignee: "ghost" }, MEMBERS)).toEqual({
      assignee: ERROR.assignee,
    });
  });

  it("checkForm ignores the hidden days field of a one-off chore", () => {
    const form = {
      ...toForm(null),
      title: "Wipe",
      repeat: "once",
      everyDays: "0",
    };

    expect(checkForm(form, MEMBERS)).toEqual({});
  });

  it("checkForm with the room's appliances and today refuses a due day out of range, an unknown appliance and effort 4", () => {
    const context = { applianceTypes: ["oven"], today: "2026-12-07" };
    const valid = {
      ...toForm(null),
      title: "Wipe",
      applianceType: "oven",
      dueOn: "2026-12-07",
    };
    const check = (changes) =>
      checkForm({ ...valid, ...changes }, MEMBERS, context);

    expect(check({})).toEqual({});
    expect(check({ dueOn: "2028-12-06" })).toEqual({}); // today + 730
    for (const dueOn of ["2026-12-06", "2028-12-07", "2026-02-30"]) {
      expect(check({ dueOn })).toEqual({ dueOn: ERROR.dueOn });
    }
    expect(check({ dueOn: "" })).toEqual({});
    expect(check({ dueOn: null })).toEqual({});
    expect(check({ applianceType: "fridge" })).toEqual({
      applianceType: ERROR.applianceType,
    });
    expect(check({ effort: 4 })).toEqual({ effort: ERROR.effort });
  });

  it("newChoreBody has exactly the nine fields with their defaults, the title trimmed and the shared pool as null", () => {
    const form = { ...toForm(null), title: "  Wipe  " };
    const body = {
      title: "Wipe",
      roomId: "a",
      recurrence: { type: "elastic", everyDays: 7 },
      minutes: 15,
      assignee: null,
      effort: 2,
      importance: 2,
      notify: "digest",
      applianceType: null,
    };

    expect(newChoreBody("a", form)).toEqual(body);
    expect(newChoreBody("a", { ...form, dueOn: "2027-01-10" })).toEqual({
      ...body,
      dueOn: "2027-01-10",
    });
  });

  it("toForm seeds the fixed fields from today, fills them from a stored rule and locks another rule", () => {
    // 2026-12-13 is a Sunday.
    expect(toForm(null, "2026-12-13")).toMatchObject({
      fixedMode: "weekly",
      weekdays: ["SU"],
      weekInterval: 1,
      monthDay: 13,
      fixedLocked: false,
    });
    expect(
      toForm(withRule("FREQ=WEEKLY;INTERVAL=2;BYDAY=TH,MO"), "2026-12-13"),
    ).toMatchObject({
      repeat: "fixed",
      fixedMode: "weekly",
      weekdays: ["MO", "TH"],
      weekInterval: 2,
      fixedLocked: false,
    });
    expect(toForm(withRule("FREQ=MONTHLY;BYDAY=FR,1FR"))).toMatchObject({
      repeat: "fixed",
      fixedLocked: true,
    });
  });

  it("checkForm checks only the shown fixed fields and not a locked rule", () => {
    const weekly = {
      ...toForm(null, "2026-12-13"),
      title: "Wipe",
      repeat: "fixed",
    };
    const monthly = { ...weekly, fixedMode: "monthly" };

    expect(checkForm(weekly, MEMBERS)).toEqual({});
    expect(
      checkForm({ ...weekly, weekdays: [], weekInterval: 5 }, MEMBERS),
    ).toEqual({ weekdays: ERROR.weekdays, weekInterval: ERROR.weekInterval });
    expect(checkForm({ ...monthly, monthDay: 32 }, MEMBERS)).toEqual({
      monthDay: ERROR.monthDay,
    });
    expect(checkForm({ ...monthly, monthDay: -1 }, MEMBERS)).toEqual({});
    expect(checkForm({ ...monthly, monthInterval: 13 }, MEMBERS)).toEqual({
      monthInterval: ERROR.monthInterval,
    });
    const nth = {
      ...monthly,
      monthlyKind: "weekday",
      ordinal: 2,
      weekday: "TU",
    };
    expect(checkForm(nth, MEMBERS)).toEqual({});
    expect(checkForm({ ...nth, ordinal: 5 }, MEMBERS)).toEqual({
      monthWeekday: ERROR.monthWeekday,
    });
    // A hidden field is not checked: the nth weekday in kind day, the day in kind weekday.
    expect(checkForm({ ...monthly, ordinal: 5 }, MEMBERS)).toEqual({});
    expect(checkForm({ ...nth, monthDay: 32 }, MEMBERS)).toEqual({});
    const yearly = {
      ...weekly,
      fixedMode: "yearly",
      yearMonth: 3,
      yearDay: 15,
      yearInterval: 2,
    };
    expect(checkForm(yearly, MEMBERS)).toEqual({});
    expect(
      checkForm({ ...yearly, yearMonth: 4, yearDay: 31 }, MEMBERS),
    ).toEqual({ yearDay: ERROR.yearDay });
    expect(checkForm({ ...yearly, yearInterval: 3 }, MEMBERS)).toEqual({
      yearInterval: ERROR.yearInterval,
    });
    expect(
      checkForm({ ...weekly, yearDay: 31, yearMonth: 4 }, MEMBERS),
    ).toEqual({});
    // The hidden weekly fields of the monthly mode, and the fields of a locked rule.
    expect(checkForm({ ...monthly, weekdays: [] }, MEMBERS)).toEqual({});
    expect(
      checkForm({ ...weekly, weekdays: [], fixedLocked: true }, MEMBERS),
    ).toEqual({});
  });

  it("newChoreBody sends a weekly rule every 2 weeks and a monthly rule on the last day", () => {
    const form = {
      ...toForm(null, "2026-12-13"),
      title: "Mop",
      repeat: "fixed",
    };

    expect(
      newChoreBody("a", { ...form, weekdays: ["TH", "MO"], weekInterval: 2 })
        .recurrence,
    ).toEqual({ type: "fixed", rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH" });
    expect(
      newChoreBody("a", { ...form, fixedMode: "monthly", monthDay: -1 })
        .recurrence,
    ).toEqual({ type: "fixed", rule: "FREQ=MONTHLY;BYMONTHDAY=-1" });
  });

  it("choreChanges gives only the changed fields, no recurrence for the same fixed days written differently, and never a locked rule", () => {
    const form = toForm(CHORE);

    expect(choreChanges(CHORE, { ...form, minutes: "20" })).toEqual({
      minutes: 20,
    });
    expect(choreChanges(CHORE, { ...form, title: "Wipe the hob " })).toEqual(
      {},
    );
    for (const rule of [
      "FREQ=WEEKLY;BYDAY=TH,MO",
      "FREQ=WEEKLY;INTERVAL=1;BYDAY=MO",
    ]) {
      const fixed = withRule(rule);
      expect(choreChanges(fixed, { ...toForm(fixed), title: "Mop" })).toEqual({
        title: "Mop",
      });
    }
    const monday = withRule("FREQ=WEEKLY;BYDAY=MO");
    expect(
      choreChanges(monday, { ...toForm(monday), weekdays: ["MO", "FR"] }),
    ).toEqual({
      recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO,FR" },
    });
    expect(
      choreChanges(CHORE, {
        ...toForm(CHORE, "2026-12-13"),
        repeat: "fixed",
      }),
    ).toEqual({ recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=SU" } });
    const locked = withRule("FREQ=MONTHLY;BYDAY=FR,1FR");
    expect(choreChanges(locked, { ...toForm(locked), title: "Mop" })).toEqual({
      title: "Mop",
    });
  });

  it("choreChanges sends a changed importance, a removed appliance and a picked due day, also for a fixed chore", () => {
    const linked = { ...CHORE, appliance: { type: "oven", name: "Old oven" } };
    const fixed = {
      ...CHORE,
      recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    };

    expect(choreChanges(CHORE, { ...toForm(CHORE), importance: 3 })).toEqual({
      importance: 3,
    });
    expect(
      choreChanges(linked, { ...toForm(linked), applianceType: null }),
    ).toEqual({ applianceType: null });
    expect(
      choreChanges(fixed, { ...toForm(fixed), dueOn: "2027-01-10" }),
    ).toEqual({ dueOn: "2027-01-10" });
  });

  it("apiFieldErrors maps recurrence to the shown repeat field: the days or the fixed rule", () => {
    const form = toForm(CHORE);

    expect(apiFieldErrors({ recurrence: "x", minutes: "y" }, form)).toEqual({
      everyDays: ERROR.everyDays,
      minutes: ERROR.minutes,
    });
    expect(
      apiFieldErrors({ recurrence: "x" }, { ...form, repeat: "once" }),
    ).toEqual({});
    expect(
      apiFieldErrors({ recurrence: "x" }, { ...form, repeat: "fixed" }),
    ).toEqual({ fixedRule: ERROR.fixedRule });
    expect(
      apiFieldErrors(
        { recurrence: "x" },
        { ...form, repeat: "fixed", fixedLocked: true },
      ),
    ).toEqual({});
    expect(apiFieldErrors({ roomId: "x" }, form)).toEqual({});
    expect(apiFieldErrors({ dueOn: "x", applianceType: "y" }, form)).toEqual({
      dueOn: ERROR.dueOn,
      applianceType: ERROR.applianceType,
    });
  });

  it("todayIn gives the household zone's day and addDays turns the year", () => {
    // Noon UTC is already the next day at UTC+14.
    expect(
      todayIn("Pacific/Kiritimati", new Date("2026-12-07T12:00:00Z")),
    ).toBe("2026-12-08");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
