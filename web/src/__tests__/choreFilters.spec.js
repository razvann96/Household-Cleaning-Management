import { describe, expect, it } from "vitest";
import {
  filterChores,
  parseFilters,
  roomOptions,
  withFilters,
} from "@/choreFilters.js";

const KITCHEN = { id: "k", name: "Kitchen" };
const BATH = { id: "b", name: "Bathroom" };
const CHORES = [
  { id: "1", room: KITCHEN, assignee: "u1", due: "overdue" },
  { id: "2", room: KITCHEN, assignee: null, due: null },
  { id: "3", room: BATH, assignee: "u2", due: "today" },
  { id: "4", room: BATH, assignee: null, due: "upcoming" },
  { id: "5", assignee: "u1", due: "today" }, // orphan: its room was deleted
];
const ids = (chores) => chores.map((c) => c.id);
const none = { room: null, assignee: null, due: [] };

describe("filterChores", () => {
  it("keeps the chores of a room, of the pool or of a member, and of any chosen due state (R1–R3)", () => {
    expect(ids(filterChores(CHORES, { ...none, room: "k" }))).toEqual([
      "1",
      "2",
    ]);
    expect(ids(filterChores(CHORES, { ...none, assignee: "pool" }))).toEqual([
      "2",
      "4",
    ]);
    expect(ids(filterChores(CHORES, { ...none, assignee: "u1" }))).toEqual([
      "1",
      "5",
    ]);
    expect(
      ids(filterChores(CHORES, { ...none, due: ["overdue", "none"] })),
    ).toEqual(["1", "2"]);
  });

  it("combines the filters with AND and leaves the input unchanged (R4)", () => {
    const before = structuredClone(CHORES);

    const shown = filterChores(CHORES, {
      room: "b",
      assignee: "pool",
      due: ["today", "upcoming"],
    });

    expect(ids(shown)).toEqual(["4"]);
    expect(ids(filterChores(CHORES, none))).toEqual(ids(CHORES));
    expect(CHORES).toEqual(before);
  });
});

describe("parseFilters and withFilters", () => {
  it("drop unknown due states, order and dedupe the rest, and keep unknown IDs (R5, R6)", () => {
    expect(parseFilters({ due: "bogus" })).toEqual(none);
    expect(parseFilters({ due: "today,overdue,today" }).due).toEqual([
      "overdue",
      "today",
    ]);
    expect(parseFilters({ room: ["gone", "k"], assignee: "" })).toEqual({
      ...none,
      room: "gone",
    });
  });

  it("replace the filters, keep the sort and leave empty filters out (R5, R7)", () => {
    const query = { sort: "room", room: "k", due: "today" };

    expect(
      withFilters(query, {
        room: null,
        assignee: "pool",
        due: ["none", "overdue"],
      }),
    ).toEqual({ sort: "room", assignee: "pool", due: "overdue,none" });
    expect(withFilters(query, none)).toEqual({ sort: "room" });
  });
});

describe("roomOptions", () => {
  it("lists each room once by name in the UI language, without orphans (R1)", () => {
    const chores = [
      { room: { id: "y", name: "Bucătărie" } },
      ...CHORES,
      { room: { id: "x", name: "Baie" } },
    ];

    expect(roomOptions(chores, "ro")).toEqual([
      { value: "x", title: "Baie" },
      { value: "b", title: "Bathroom" },
      { value: "y", title: "Bucătărie" },
      { value: "k", title: "Kitchen" },
    ]);
  });
});
