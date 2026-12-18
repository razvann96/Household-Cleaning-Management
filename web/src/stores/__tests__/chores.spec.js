import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";
import { useChoresStore } from "../chores.js";
import { useRoomsStore } from "../rooms.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}));

const chore = (id, roomId) => ({ id, room: { id: roomId, name: roomId } });

describe("chores store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  it("loads the chores and the time zone, and returns the chores of one room in order", async () => {
    get.mockImplementation(async (path) =>
      path === "/households/h1/chores"
        ? [chore("c1", "a"), chore("c2", "b"), chore("c3", "a")]
        : { timezone: "Europe/Bucharest" },
    );
    const store = useChoresStore();

    await store.load();

    expect(store.state).toBe("loaded");
    expect(store.timezone).toBe("Europe/Bucharest");
    expect(store.byRoom("a").map((c) => c.id)).toEqual(["c1", "c3"]);
    expect(store.byRoom("x")).toEqual([]);

    store.reset();

    expect(store.chores).toEqual([]);
    expect(store.timezone).toBeNull();
    expect(store.state).toBe("idle");
  });

  it("create places the answered chore in due order and counts it in its room; update moves an edited chore", async () => {
    const due = (id, nextDueAt) => ({ ...chore(id, "a"), nextDueAt });
    const store = useChoresStore();
    const rooms = useRoomsStore();
    store.chores = [due("c1", "2026-12-01"), due("c2", null)];
    rooms.rooms = [{ id: "a", choreCount: 2 }];
    post.mockResolvedValue(due("c3", "2026-12-05"));

    await store.create({ title: "New" });

    expect(post).toHaveBeenCalledWith("/households/h1/chores", {
      title: "New",
    });
    expect(store.chores.map((c) => c.id)).toEqual(["c1", "c3", "c2"]);
    expect(rooms.roomById("a").choreCount).toBe(3);

    patch.mockResolvedValue(due("c1", "2026-12-09"));
    await store.update("c1", { minutes: 20 });

    expect(patch).toHaveBeenCalledWith("/households/h1/chores/c1", {
      minutes: 20,
    });
    expect(store.chores.map((c) => c.id)).toEqual(["c3", "c1", "c2"]);
  });

  it("update keeps a chore whose due date did not change in its place among equal dates", async () => {
    const store = useChoresStore();
    store.chores = [chore("c1", "a"), chore("c2", "a"), chore("c3", "a")]; // all never due
    patch.mockResolvedValue({ ...chore("c1", "a"), minutes: 20 });

    await store.update("c1", { minutes: 20 });

    expect(store.chores.map((c) => c.id)).toEqual(["c1", "c2", "c3"]);
    expect(store.chores[0].minutes).toBe(20);
  });

  it("remove drops the chore and lowers its room's count, on 204 and on 404", async () => {
    const store = useChoresStore();
    const rooms = useRoomsStore();
    store.chores = [chore("c1", "a"), chore("c2", "a"), chore("c3", "b")];
    rooms.rooms = [{ id: "a", choreCount: 2 }];
    del.mockResolvedValue(null);

    await store.remove("c1");

    expect(del).toHaveBeenCalledWith("/households/h1/chores/c1");
    expect(store.chores.map((c) => c.id)).toEqual(["c2", "c3"]);
    expect(rooms.roomById("a").choreCount).toBe(1);

    del.mockRejectedValue(new ApiError(404, "chore not found"));
    await store.remove("c2");

    expect(store.chores.map((c) => c.id)).toEqual(["c3"]);
    expect(rooms.roomById("a").choreCount).toBe(0);
  });

  it("remove rejects and changes nothing when the DELETE fails", async () => {
    const store = useChoresStore();
    const rooms = useRoomsStore();
    store.chores = [chore("c1", "a")];
    rooms.rooms = [{ id: "a", choreCount: 1 }];
    del.mockRejectedValue(new ApiError(500, "boom"));

    await expect(store.remove("c1")).rejects.toMatchObject({ status: 500 });

    expect(store.chores.map((c) => c.id)).toEqual(["c1"]);
    expect(rooms.roomById("a").choreCount).toBe(1);
  });

  it("goes to error when the household request fails", async () => {
    get.mockImplementation(async (path) => {
      if (path === "/households/h1/chores") {
        return [];
      }
      throw new Error("boom");
    });
    const store = useChoresStore();

    await store.load();

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBeNull();
  });
});

describe("chores store refresh", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  async function loaded() {
    get.mockImplementation(async (path) =>
      path === "/households/h1/chores"
        ? [chore("c1", "k")]
        : { timezone: "Europe/Bucharest", members: {} },
    );
    const store = useChoresStore();
    await store.load();
    get.mockReset();
    return store;
  }

  it("replaces a loaded chore list without the loading state, and keeps it when the GET fails", async () => {
    const store = await loaded();
    get.mockResolvedValue([chore("c1", "k"), chore("c2", "k")]);

    const refreshing = store.refresh();
    expect(store.state).toBe("loaded");
    await refreshing;

    expect(get).toHaveBeenCalledExactlyOnceWith("/households/h1/chores");
    expect(store.chores.map(({ id }) => id)).toEqual(["c1", "c2"]);
    expect(store.timezone).toBe("Europe/Bucharest");
    expect(store.state).toBe("loaded");

    get.mockRejectedValue(new ApiError(500, "down"));
    await expect(store.refresh()).resolves.toBeUndefined();
    expect(store.chores.map(({ id }) => id)).toEqual(["c1", "c2"]);
    expect(store.state).toBe("loaded");
  });

  it("writes nothing when the answer arrives after a reset (household switch)", async () => {
    const store = await loaded();
    let answer;
    get.mockReturnValue(new Promise((resolve) => (answer = resolve)));

    const refreshing = store.refresh();
    store.reset();
    answer([chore("c2", "k")]);
    await refreshing;

    expect(store.chores).toEqual([]);
    expect(store.state).toBe("idle");
  });
});
