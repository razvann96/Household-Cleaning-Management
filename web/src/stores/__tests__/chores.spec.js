import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { get } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";
import { useChoresStore } from "../chores.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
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
