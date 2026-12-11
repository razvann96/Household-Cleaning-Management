import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get, patch, post } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));

describe("household store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("loads the profile once per user and takes the newest household as the current one", async () => {
    get.mockResolvedValue({ id: "u1", householdIds: ["a", "b"] });
    const store = useHouseholdStore();

    await store.ensureLoaded("u1");
    await store.ensureLoaded("u1");

    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith("/me");
    expect(store.state).toBe("loaded");
    expect(store.currentId).toBe("b");

    get.mockResolvedValue({ id: "u2", householdIds: [] });
    await store.ensureLoaded("u2");

    expect(get).toHaveBeenCalledTimes(2);
    expect(store.currentId).toBeNull();
  });

  it("goes to error, never to no household, when the profile request fails, and loads again on the next call", async () => {
    get.mockRejectedValue(new ApiError(500, "boom"));
    const store = useHouseholdStore();

    await store.ensureLoaded("u1");

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBe(500);
    expect(store.currentId).toBeNull();

    get.mockResolvedValue({ householdIds: ["h1"] });
    await store.ensureLoaded("u1");

    expect(get).toHaveBeenCalledTimes(2);
    expect(store.state).toBe("loaded");
    expect(store.errorStatus).toBeNull();
    expect(store.currentId).toBe("h1");
  });

  it("keeps the preferences of the loaded profile; updateProfile replaces them only when the PATCH succeeds", async () => {
    const budget = {
      sun: 0,
      mon: 30,
      tue: 30,
      wed: 30,
      thu: 30,
      fri: 30,
      sat: 60,
    };
    get.mockResolvedValue({
      id: "u1",
      householdIds: ["h1"],
      locale: "ro",
      timeBudget: budget,
      theme: { palette: "sage", mode: "dark" },
      email: "ana@example.com",
    });
    const store = useHouseholdStore();
    await store.ensureLoaded("u1");

    expect(store.profile).toEqual({
      locale: "ro",
      timeBudget: budget,
      theme: { palette: "sage", mode: "dark" },
    });

    patch.mockResolvedValue({
      id: "u1",
      householdIds: ["h1"],
      locale: "ro",
      timeBudget: budget,
      digestTime: "07:30",
      theme: { palette: "lavender", mode: "light" },
    });
    await store.updateProfile({ digestTime: "07:30" });

    expect(patch).toHaveBeenCalledWith("/me", { digestTime: "07:30" });
    expect(store.profile).toEqual({
      locale: "ro",
      timeBudget: budget,
      digestTime: "07:30",
      theme: { palette: "lavender", mode: "light" },
    });

    patch.mockRejectedValue(new ApiError(500, "boom"));

    await expect(store.updateProfile({ locale: "en" })).rejects.toMatchObject({
      status: 500,
    });
    expect(store.profile.locale).toBe("ro");
    expect(store.state).toBe("loaded");
  });

  it("keeps the away period of the loaded profile and of a PATCH answer, and drops it once cleared", async () => {
    const away = { from: "2026-12-20", to: "2026-12-27" };
    get.mockResolvedValue({
      id: "u1",
      householdIds: ["h1"],
      locale: "ro",
      away,
    });
    const store = useHouseholdStore();
    await store.ensureLoaded("u1");

    expect(store.profile.away).toEqual(away);

    const longer = { from: "2026-12-20", to: "2026-12-31" };
    patch.mockResolvedValue({ id: "u1", locale: "ro", away: longer });
    await store.updateProfile({ away: longer });

    expect(store.profile.away).toEqual(longer);

    patch.mockResolvedValue({ id: "u1", locale: "ro" });
    await store.updateProfile({ away: null });

    expect(patch).toHaveBeenLastCalledWith("/me", { away: null });
    expect(store.profile).toEqual({ locale: "ro" });
  });

  it("loads the profile again for the same user after forget", async () => {
    get.mockResolvedValue({ id: "u1", householdIds: [], locale: "en" });
    const store = useHouseholdStore();
    await store.ensureLoaded("u1");

    store.forget();
    await store.ensureLoaded("u1");

    expect(get).toHaveBeenCalledTimes(2);
    expect(store.state).toBe("loaded");
  });

  it("creates a household and makes it current; a rejected create keeps the current one", async () => {
    const store = useHouseholdStore();
    store.householdIds = ["h1"];
    const body = {
      name: "Home",
      templateId: "studio",
      timezone: "Europe/Bucharest",
      locale: "ro",
    };
    post.mockResolvedValue({ id: "h2", name: "Home" });

    const household = await store.create(body);

    expect(post).toHaveBeenCalledWith("/households", body);
    expect(household.id).toBe("h2");
    expect(store.currentId).toBe("h2");

    post.mockRejectedValue(new ApiError(409, "conflict"));

    await expect(store.create(body)).rejects.toMatchObject({ status: 409 });
    expect(store.currentId).toBe("h2");
  });

  it("joins through an invite: a new household is appended and becomes current, an existing one keeps its place", async () => {
    const store = useHouseholdStore();
    store.householdIds = ["h1", "h2"];
    post.mockResolvedValue({ householdId: "h3" });

    const joined = await store.join("tok/en");

    expect(post).toHaveBeenCalledWith("/invites/tok%2Fen/accept");
    expect(joined).toBe("h3");
    expect(store.householdIds).toEqual(["h1", "h2", "h3"]);
    expect(store.currentId).toBe("h3");

    post.mockResolvedValue({ householdId: "h1" });

    await store.join("again");

    expect(store.householdIds).toEqual(["h1", "h2", "h3"]);
    expect(store.currentId).toBe("h3");
  });

  it("selects a household only after the PATCH succeeds, keeps it on a failure, and falls back to the newest for a stale choice", async () => {
    get.mockResolvedValue({
      householdIds: ["h1", "h2"],
      currentHouseholdId: "h1",
    });
    const store = useHouseholdStore();
    await store.ensureLoaded("u1");
    expect(store.currentId).toBe("h1");

    let resolvePatch;
    patch.mockReturnValue(
      new Promise((resolve) => {
        resolvePatch = resolve;
      }),
    );
    const selecting = store.select("h2");
    expect(patch).toHaveBeenCalledWith("/me", { currentHouseholdId: "h2" });
    expect(store.currentId).toBe("h1");
    resolvePatch({ householdIds: ["h1", "h2"], currentHouseholdId: "h2" });
    await selecting;
    expect(store.currentId).toBe("h2");

    patch.mockRejectedValue(new ApiError(403, "Not a member"));
    await expect(store.select("h1")).rejects.toMatchObject({ status: 403 });
    expect(store.currentId).toBe("h2");

    store.householdIds = ["h1"]; // h2 left the list: the newest is current (R4)
    expect(store.currentId).toBe("h1");
  });

  it("drops a left household and applies the profile; a failed profile read still drops it and keeps the state", async () => {
    get.mockResolvedValue({
      householdIds: ["h1", "h2", "h3"],
      currentHouseholdId: "h2",
    });
    const store = useHouseholdStore();
    await store.ensureLoaded("u1");
    get.mockResolvedValue({
      householdIds: ["h1", "h3"],
      currentHouseholdId: "h1",
    });

    await store.dropHousehold("h2");

    expect(get).toHaveBeenLastCalledWith("/me");
    expect(store.householdIds).toEqual(["h1", "h3"]);
    expect(store.currentId).toBe("h1");

    get.mockRejectedValue(new ApiError(500, "boom"));

    await store.dropHousehold("h1");

    expect(store.householdIds).toEqual(["h3"]);
    expect(store.currentId).toBe("h3");
    expect(store.state).toBe("loaded");
  });
});
