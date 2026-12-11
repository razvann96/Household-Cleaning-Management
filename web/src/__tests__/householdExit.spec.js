import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged } from "firebase/auth";
import { get } from "@/api/http.js";
import { exitHousehold } from "@/householdExit.js";
import { authGuard, routes } from "@/router/index.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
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
}));

// The real route table and guard; the profile is loaded through ensureLoaded, as in the app.
async function onSettingsWith(householdIds) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback({ uid: "u1" }));
  });
  get.mockResolvedValue({ householdIds });
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  await router.push("/settings");
  return router;
}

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
