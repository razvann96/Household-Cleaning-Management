import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCreateChoreBody } from "../src/validation/chores.js";

const TODAY = "2026-12-05";
const CONTEXT = {
  actions: ["vacuum"],
  applianceTypes: ["fridge"],
  members: { "member-1": { name: "Ana", role: "owner" } },
  today: TODAY,
};
const VALID = {
  title: "Water the plants",
  roomId: "kitchen",
  recurrence: { type: "elastic", everyDays: 7 },
};
const fieldsOf = (changes) =>
  parseCreateChoreBody({ ...VALID, ...changes }, CONTEXT).fields;

test("a fixed recurrence answers the not-supported placeholder; an elastic one needs everyDays 1 to 365", () => {
  for (const recurrence of [
    { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    { type: "elastic", everyDays: 0 },
  ]) {
    assert.deepEqual(
      Object.keys(fieldsOf({ recurrence })),
      ["recurrence"],
      JSON.stringify(recurrence),
    );
  }
  assert.equal(
    fieldsOf({ recurrence: { type: "fixed", rule: "FREQ=DAILY" } }).recurrence,
    "Fixed repeat rules are not supported yet",
  );
});

test("dueOn in the past or not a real day, and an assignee who is not a member, are refused", () => {
  for (const dueOn of ["2026-12-04", "2026-02-30", "2026-13-01"]) {
    assert.deepEqual(Object.keys(fieldsOf({ dueOn })), ["dueOn"], dueOn);
  }
  for (const assignee of ["constructor", "someone-else"]) {
    assert.deepEqual(
      Object.keys(fieldsOf({ assignee })),
      ["assignee"],
      assignee,
    );
  }
  assert.equal(
    parseCreateChoreBody(
      { ...VALID, dueOn: TODAY, assignee: "member-1" },
      CONTEXT,
    ).value.dueOn,
    TODAY,
  );
});
