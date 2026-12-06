import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";
import { useRoomsStore } from "../rooms.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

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
});
