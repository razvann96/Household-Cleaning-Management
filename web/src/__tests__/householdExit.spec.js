import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged } from "firebase/auth";
import { ApiError, get, onApiError } from "@/api/http.js";
import { exitHousehold, NOT_MEMBER, watchRemoval } from "@/householdExit.js";
import { authGuard, routes } from "@/router/index.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";
import { useRoomsStore } from "@/stores/rooms.js";

// No real Firebase (TEST-5): the listener reports the test's user in a microtask.
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/firebase.js", () => ({ getAppAuth: () => ({}) }));
vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  onApiError: vi.fn(),
}));

// The real route table and guard; the profile is loaded through ensureLoaded, as in the app.
async function onPageWith(path, householdIds, currentHouseholdId) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback({ uid: "u1" }));
  });
  get.mockResolvedValue({ householdIds, currentHouseholdId });
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  await router.push(path);
  return router;
}

const onSettingsWith = (householdIds) => onPageWith("/settings", householdIds);

describe("exitHousehold", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("drops the household, resets rooms and chores and opens Today of the remaining household", async () => {
    const router = await onSettingsWith(["h1", "h2"]);
    const rooms = useRoomsStore();
    const chores = useChoresStore();
    rooms.state = "loaded";
    chores.state = "loaded";
    get.mockResolvedValue({ householdIds: ["h1"] });

    await exitHousehold(router, "h2");

    expect(useHouseholdStore().currentId).toBe("h1");
    expect(rooms.state).toBe("idle");
    expect(chores.state).toBe("idle");
    expect(router.currentRoute.value.name).toBe("today");
  });

  it("sends a user with no household left to onboarding", async () => {
    const router = await onSettingsWith(["h1"]);
    expect(router.currentRoute.value.name).toBe("settings");
    get.mockResolvedValue({ householdIds: [] });

    await exitHousehold(router, "h1");

    expect(useHouseholdStore().currentId).toBeNull();
    expect(router.currentRoute.value.name).toBe("onboarding");
  });
});

describe("watchRemoval", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  // The listener App.vue registers; onApiError is mocked, so the test calls it as http.js would.
  function listenerOf(router) {
    watchRemoval(router);
    return onApiError.mock.calls[0][0];
  }
  const notMember = () => new ApiError(403, NOT_MEMBER);

  it("on the membership 403 for the current household, opens Today of the remaining household with the notice", async () => {
    const router = await onPageWith("/rooms", ["h1", "h2"], "h2");
    const listener = listenerOf(router);
    get.mockResolvedValue({ householdIds: ["h1"], currentHouseholdId: "h1" });

    listener(notMember(), "/households/h2/rooms");
    await flushPromises();

    expect(useHouseholdStore().currentId).toBe("h1");
    expect(useHouseholdStore().removedNotice).toBe(true);
    expect(router.currentRoute.value.name).toBe("today");
  });

  it("sends a user with no household left to onboarding, with the notice", async () => {
    const router = await onPageWith("/rooms", ["h1"], "h1");
    const listener = listenerOf(router);
    get.mockResolvedValue({ householdIds: [] });

    listener(notMember(), "/households/h1/rooms");
    await flushPromises();

    expect(useHouseholdStore().removedNotice).toBe(true);
    expect(router.currentRoute.value.name).toBe("onboarding");
  });

  it("ignores a role 403, another household's 403 and the 403 of PATCH /me", async () => {
    const router = await onPageWith("/rooms", ["h1", "h2"], "h2");
    const listener = listenerOf(router);
    get.mockClear();

    listener(
      new ApiError(403, "Only the household owner can do this"),
      "/households/h2/members/u2",
    );
    listener(notMember(), "/households/h9/rooms");
    listener(notMember(), "/households/h20/rooms"); // a prefix of h2's path is not h2
    listener(notMember(), "/me");
    await flushPromises();

    expect(get).not.toHaveBeenCalled();
    expect(useHouseholdStore().removedNotice).toBe(false);
    expect(router.currentRoute.value.name).toBe("rooms");
  });

  it("runs one exit for several 403s that arrive together", async () => {
    const router = await onPageWith("/rooms", ["h1", "h2"], "h2");
    const listener = listenerOf(router);
    const household = useHouseholdStore();
    const notice = vi.spyOn(household, "showRemovedNotice");
    const replace = vi.spyOn(router, "replace");
    get.mockClear();
    get.mockResolvedValue({ householdIds: ["h1"], currentHouseholdId: "h1" });

    listener(notMember(), "/households/h2/rooms");
    listener(notMember(), "/households/h2/chores");
    listener(notMember(), "/households/h2");
    await flushPromises();

    expect(get).toHaveBeenCalledExactlyOnceWith("/me");
    expect(replace).toHaveBeenCalledOnce();
    expect(notice).toHaveBeenCalledOnce();
  });

  it("on Today, reloads the plan of the remaining household", async () => {
    const router = await onPageWith("/", ["h1", "h2"], "h2");
    const listener = listenerOf(router);
    const household = useHouseholdStore();
    const loadedFor = [];
    vi.spyOn(usePlanStore(), "load").mockImplementation(async () => {
      loadedFor.push(household.currentId);
    });
    get.mockResolvedValue({ householdIds: ["h1"], currentHouseholdId: "h1" });

    listener(notMember(), "/households/h2/plan");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("today");
    expect(loadedFor).toEqual(["h1"]);
  });
});
