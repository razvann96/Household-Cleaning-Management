import { describe, expect, it } from "vitest";
import { formatSort, parseSort, sortChores } from "@/choreSort.js";

const chore = (title, fields = {}) => ({
  title,
  nextDueAt: "2026-12-10T00:00:00.000Z",
  importance: 2,
  minutes: 10,
  room: { id: "k", name: "Kitchen" },
  ...fields,
});
const titles = (chores) => chores.map((c) => c.title);

describe("sortChores", () => {
  it("orders the ties of the first criterion by the next one and leaves the input unchanged (R3)", () => {
    const input = [
      chore("A", { importance: 2, minutes: 5 }),
      chore("B", { importance: 3, minutes: 20 }),
      chore("C", { importance: 3, minutes: 10 }),
    ];
    const before = structuredClone(input);

    const sorted = sortChores(input, [
      { key: "importance", desc: true },
      { key: "minutes", desc: false },
    ]);

    expect(titles(sorted)).toEqual(["C", "B", "A"]);
    expect(input).toEqual(before);
  });

  it("keeps a never-due chore last in both directions and ends full ties by title (R4)", () => {
    const input = [
      chore("Never", { nextDueAt: null }),
      chore("Zeta", { nextDueAt: "2026-12-09T00:00:00.000Z" }),
      chore("Alpha", { nextDueAt: "2026-12-09T00:00:00.000Z" }),
      chore("Late", { nextDueAt: "2026-12-20T00:00:00.000Z" }),
    ];

    expect(titles(sortChores(input, [{ key: "due", desc: false }]))).toEqual([
      "Alpha",
      "Zeta",
      "Late",
      "Never",
    ]);
    expect(titles(sortChores(input, [{ key: "due", desc: true }]))).toEqual([
      "Late",
      "Alpha",
      "Zeta",
      "Never",
    ]);
  });

  it("orders rooms by name in the UI language (R5)", () => {
    const input = [
      chore("Wash", { room: { id: "b", name: "Bucătărie" } }),
      chore("Scrub", { room: { id: "a", name: "Baie" } }),
    ];

    const sorted = sortChores(input, [{ key: "room", desc: false }], "ro");

    expect(titles(sorted)).toEqual(["Scrub", "Wash"]);
  });
});

describe("parseSort and formatSort", () => {
  it("read and write the same query text (R7)", () => {
    const criteria = parseSort("room,-minutes");

    expect(criteria).toEqual([
      { key: "room", desc: false },
      { key: "minutes", desc: true },
    ]);
    expect(formatSort(criteria)).toBe("room,-minutes");
  });

  it("drop unknown and repeated keys and fall back to due ascending (R8)", () => {
    const due = [{ key: "due", desc: false }];

    expect(parseSort("foo,due,-due")).toEqual(due);
    expect(parseSort("")).toEqual(due);
    expect(parseSort(undefined)).toEqual(due);
    expect(parseSort(["-importance,foo", "room"])).toEqual([
      { key: "importance", desc: true },
    ]);
  });

  it("accept only the given keys (room-chores-sort R3, R5)", () => {
    const keys = ["due", "importance", "minutes"];

    expect(parseSort("room,-minutes", keys)).toEqual([
      { key: "minutes", desc: true },
    ]);
    expect(parseSort("room", keys)).toEqual([{ key: "due", desc: false }]);
  });
});
