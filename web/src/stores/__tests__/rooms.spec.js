import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { useChoresStore } from "../chores.js";
import { useHouseholdStore } from "../household.js";
import { useRoomsStore } from "../rooms.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}));

const KITCHEN = { id: "kitchen", name: "Bucătărie", appliances: ["oven"] };
const BATH = { id: "a", name: "Baie", appliances: [] };

// Both stores filled as after a load, without the GET requests.
function seed() {
  const store = useRoomsStore();
  store.rooms = [KITCHEN, BATH];
  useChoresStore().chores = [
    { id: "c1", room: { id: "kitchen", name: "Bucătărie" } },
    { id: "c2", room: { id: "a", name: "Baie" } },
  ];
  return store;
}

describe("rooms store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  it("loads the rooms of the household and finds one by ID", async () => {
    const rooms = [
      { id: "a", name: "Kitchen" },
      { id: "b", name: "Bathroom" },
    ];
    get.mockResolvedValue(rooms);
    const store = useRoomsStore();
    expect(store.state).toBe("idle");

    const loading = store.load();
    expect(store.state).toBe("loading");
    await loading;

    expect(get).toHaveBeenCalledWith("/households/h1/rooms");
    expect(store.rooms).toEqual(rooms);
    expect(store.state).toBe("loaded");
    expect(store.roomById("b")).toEqual(rooms[1]);
    expect(store.roomById("x")).toBeUndefined();

    store.reset();

    expect(store.rooms).toEqual([]);
    expect(store.state).toBe("idle");
  });

  it("goes to error with the status of an ApiError", async () => {
    get.mockRejectedValue(new ApiError(500, "boom"));
    const store = useRoomsStore();

    await store.load();

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBe(500);
  });

  it("goes to error without calling the API when there is no household ID", async () => {
    useHouseholdStore().householdIds = [];
    const store = useRoomsStore();

    await store.load();

    expect(get).not.toHaveBeenCalled();
    expect(store.state).toBe("error");
    expect(store.errorStatus).toBeNull();
  });

  it("create posts the type, name and locale and appends the new room", async () => {
    const created = { id: "n1", type: "bathroom", name: "Baie 2" };
    post.mockResolvedValue(created);
    const store = seed();

    const room = await store.create({
      type: "bathroom",
      name: "Baie 2",
      locale: "ro",
    });

    expect(post).toHaveBeenCalledWith("/households/h1/rooms", {
      type: "bathroom",
      name: "Baie 2",
      locale: "ro",
    });
    expect(room).toEqual(created);
    expect(store.rooms).toEqual([KITCHEN, BATH, created]);
  });

  it("rename updates the room and the room name of its chores", async () => {
    patch.mockResolvedValue({ ...KITCHEN, name: "Bucătărie mare" });
    const store = seed();

    await store.rename("kitchen", "Bucătărie mare");

    expect(patch).toHaveBeenCalledWith("/households/h1/rooms/kitchen", {
      name: "Bucătărie mare",
    });
    expect(store.roomById("kitchen").name).toBe("Bucătărie mare");
    expect(store.roomById("kitchen").appliances).toEqual(["oven"]);
    const chores = useChoresStore();
    expect(chores.byRoom("kitchen")[0].room.name).toBe("Bucătărie mare");
    expect(chores.byRoom("a")[0].room.name).toBe("Baie");
  });

  it("remove with cascade deletes the room and drops it and its chores", async () => {
    del.mockResolvedValue(null);
    const store = seed();

    await store.remove("a", { cascade: true });

    expect(del).toHaveBeenCalledWith("/households/h1/rooms/a?cascade=true");
    expect(store.roomById("a")).toBeUndefined();
    expect(store.rooms).toEqual([KITCHEN]);
    expect(useChoresStore().chores.map((chore) => chore.id)).toEqual(["c1"]);
  });

  describe("appliances", () => {
    const FRIDGE = { type: "fridge", name: "" };
    const ROOM = { id: "kitchen", name: "Bucătărie", appliances: [FRIDGE] };
    const OTHER = { id: "b", name: "Cămară", appliances: [FRIDGE] };

    function seedAppliances() {
      const store = useRoomsStore();
      store.rooms = [ROOM, OTHER];
      useChoresStore().chores = [
        { id: "c1", room: { id: "kitchen" }, appliance: FRIDGE },
        { id: "c2", room: { id: "b" }, appliance: FRIDGE },
        { id: "c3", room: { id: "kitchen" }, appliance: null },
      ];
      return store;
    }

    it("addAppliance posts the appliance, replaces the room and reloads the chores", async () => {
      const answer = {
        ...ROOM,
        appliances: [FRIDGE, { type: "oven", name: "Cuptor" }],
      };
      const reloaded = [{ id: "c9", room: { id: "kitchen" } }];
      post.mockResolvedValue(answer);
      get.mockImplementation(async (path) =>
        path === "/households/h1/chores" ? reloaded : { timezone: "UTC" },
      );
      const store = seedAppliances();

      const room = await store.addAppliance("kitchen", {
        type: "oven",
        name: "Cuptor",
        locale: "ro",
      });

      expect(post).toHaveBeenCalledWith(
        "/households/h1/rooms/kitchen/appliances",
        { type: "oven", name: "Cuptor", locale: "ro" },
      );
      expect(room).toEqual(answer);
      expect(store.rooms).toEqual([answer, OTHER]);
      expect(get).toHaveBeenCalledWith("/households/h1/chores");
      expect(useChoresStore().chores).toEqual(reloaded);
    });

    it("renameAppliance updates the room and only that room's appliance chores", async () => {
      const answer = {
        ...ROOM,
        appliances: [{ type: "fridge", name: "Frigider mic" }],
      };
      patch.mockResolvedValue(answer);
      const store = seedAppliances();

      await store.renameAppliance("kitchen", "fridge", "Frigider mic");

      expect(patch).toHaveBeenCalledWith(
        "/households/h1/rooms/kitchen/appliances/fridge",
        { name: "Frigider mic" },
      );
      expect(store.roomById("kitchen")).toEqual(answer);
      const [own, other, none] = useChoresStore().chores;
      expect(own.appliance).toEqual({ type: "fridge", name: "Frigider mic" });
      expect(other.appliance).toEqual(FRIDGE);
      expect(none.appliance).toBeNull();
    });

    it("removeAppliance with cascade drops the appliance and only that room's appliance chores", async () => {
      del.mockResolvedValue(null);
      const store = seedAppliances();

      await store.removeAppliance("kitchen", "fridge", { cascade: true });

      expect(del).toHaveBeenCalledWith(
        "/households/h1/rooms/kitchen/appliances/fridge?cascade=true",
      );
      expect(store.roomById("kitchen").appliances).toEqual([]);
      expect(store.roomById("b")).toEqual(OTHER);
      expect(useChoresStore().chores.map((chore) => chore.id)).toEqual([
        "c2",
        "c3",
      ]);
    });
  });
});

describe("rooms store refresh", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  async function loaded() {
    get.mockResolvedValue([KITCHEN]);
    const store = useRoomsStore();
    await store.load();
    return store;
  }

  it("replaces a loaded list without the loading state, and keeps it when the GET fails", async () => {
    const store = await loaded();
    get.mockResolvedValue([KITCHEN, BATH]);

    const refreshing = store.refresh();
    expect(store.state).toBe("loaded");
    await refreshing;

    expect(get).toHaveBeenLastCalledWith("/households/h1/rooms");
    expect(store.rooms).toEqual([KITCHEN, BATH]);
    expect(store.state).toBe("loaded");

    get.mockRejectedValue(new ApiError(500, "down"));
    await expect(store.refresh()).resolves.toBeUndefined();
    expect(store.rooms).toEqual([KITCHEN, BATH]);
    expect(store.state).toBe("loaded");
  });

  it("writes nothing when the answer arrives after a reset (household switch)", async () => {
    const store = await loaded();
    let answer;
    get.mockReturnValue(new Promise((resolve) => (answer = resolve)));

    const refreshing = store.refresh();
    store.reset();
    answer([KITCHEN, BATH]);
    await refreshing;

    expect(store.rooms).toEqual([]);
    expect(store.state).toBe("idle");
  });
});
