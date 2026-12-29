import { describe, expect, it } from "vitest";
import catalog from "../../../api/src/catalog/catalog.json";
import { buildTemplateDocument } from "../../../api/src/catalog/templates.js";
import { allIds, buildTree, countKept, excludeOf } from "@/onboardingTree.js";

const name = {
  room: (type, n) => (n > 1 ? `${type} ${n}` : type),
  appliance: (type) => type,
  chore: (id) => id,
};

const house = () =>
  buildTree(
    buildTemplateDocument(
      catalog,
      catalog.templates.find(({ id }) => id === "house"),
    ),
    name,
  );

// A small template: a room with one chore of its own and an appliance with two.
const small = () =>
  buildTree(
    {
      rooms: [
        {
          roomType: "kitchen",
          chores: [{ id: "k1" }],
          appliances: [
            { appliance: "fridge", chores: [{ id: "f1" }, { id: "f2" }] },
          ],
        },
        { roomType: "pantry", chores: [{ id: "p1" }], appliances: [] },
      ],
    },
    name,
  );

describe("buildTree", () => {
  // T1: the IDs the API builds (build.js is not imported: it needs the Admin SDK).
  it("builds the room and chore IDs the API builds for the house template", () => {
    const tree = house();

    expect(tree.map((room) => room.roomId)).toEqual([
      "kitchen",
      "pantry",
      "bathroom",
      "bathroom-2",
      "living-room",
      "bedroom",
      "bedroom-2",
      "kids-room",
      "office",
      "hallway",
      "balcony",
    ]);
    expect(tree[6].title).toBe("bedroom 2");
    const kitchen = tree[0].children.filter((child) => !child.type);
    expect(kitchen.map((chore) => chore.id)).toEqual([
      "kitchen--kitchen-wipe-counters",
      "kitchen--kitchen-disinfect-sink",
      "kitchen--kitchen-mop-floor",
      "kitchen--kitchen-wipe-cabinets",
    ]);
    const fridge = tree[0].children.find((child) => child.type === "fridge");
    expect(fridge.children.map((chore) => chore.id)).toEqual([
      "kitchen--fridge-wipe-shelves",
      "kitchen--fridge-disinfect-seals",
    ]);
    expect(new Set(allIds(tree)).size).toBe(allIds(tree).length);
  });
});

describe("excludeOf", () => {
  // T2
  it("lists only what is unticked, and nothing when all is ticked", () => {
    const tree = small();
    const all = () => new Set(allIds(tree));

    expect(excludeOf(tree, all())).toBeNull();

    const noPantry = all();
    for (const id of ["room:pantry", "pantry--p1"]) {
      noPantry.delete(id);
    }
    expect(excludeOf(tree, noPantry)).toEqual({ rooms: ["pantry"] });

    const noChore = all();
    noChore.delete("kitchen--k1");
    noChore.delete("room:kitchen"); // classic: a partly ticked parent is not selected
    expect(excludeOf(tree, noChore)).toEqual({ chores: ["kitchen--k1"] });

    const noFridge = all();
    for (const id of [
      "appliance:kitchen/fridge",
      "kitchen--f1",
      "kitchen--f2",
      "room:kitchen",
    ]) {
      noFridge.delete(id);
    }
    expect(excludeOf(tree, noFridge)).toEqual({
      appliances: [{ roomId: "kitchen", type: "fridge" }],
    });
  });
});

describe("countKept", () => {
  // T3
  it("drops the rooms, appliances and chores that exclude lists", () => {
    const tree = small();

    expect(countKept(tree, null)).toEqual({ rooms: 2, chores: 4 });
    expect(countKept(tree, { rooms: ["pantry"] })).toEqual({
      rooms: 1,
      chores: 3,
    });
    expect(
      countKept(tree, { appliances: [{ roomId: "kitchen", type: "fridge" }] }),
    ).toEqual({ rooms: 2, chores: 2 });
    expect(countKept(tree, { chores: ["kitchen--k1", "kitchen--f2"] })).toEqual(
      {
        rooms: 2,
        chores: 2,
      },
    );
  });
});
