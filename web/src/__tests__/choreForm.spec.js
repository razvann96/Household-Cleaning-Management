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

  it("newChoreBody has exactly the five fields, the title trimmed and the shared pool as null", () => {
    const form = { ...toForm(null), title: "  Wipe  " };

    expect(newChoreBody("a", form)).toEqual({
      title: "Wipe",
      roomId: "a",
      recurrence: { type: "elastic", everyDays: 7 },
      minutes: 15,
      assignee: null,
    });
  });

  it("choreChanges gives only the changed fields, nothing for a trailing space, and never a fixed rule", () => {
    const form = toForm(CHORE);
    const fixed = {
      ...CHORE,
      recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    };

    expect(choreChanges(CHORE, { ...form, minutes: "20" })).toEqual({
      minutes: 20,
    });
    expect(choreChanges(CHORE, { ...form, title: "Wipe the hob " })).toEqual(
      {},
    );
    expect(choreChanges(fixed, { ...toForm(fixed), title: "Mop" })).toEqual({
      title: "Mop",
    });
  });

  it("apiFieldErrors maps recurrence to the days field only while it is shown", () => {
    const form = toForm(CHORE);

    expect(apiFieldErrors({ recurrence: "x", minutes: "y" }, form)).toEqual({
      everyDays: ERROR.everyDays,
      minutes: ERROR.minutes,
    });
    expect(
      apiFieldErrors({ recurrence: "x" }, { ...form, repeat: "once" }),
    ).toEqual({});
    expect(apiFieldErrors({ roomId: "x" }, form)).toEqual({});
  });

  it("todayIn gives the household zone's day and addDays turns the year", () => {
    // Noon UTC is already the next day at UTC+14.
    expect(
      todayIn("Pacific/Kiritimati", new Date("2026-12-07T12:00:00Z")),
    ).toBe("2026-12-08");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});
