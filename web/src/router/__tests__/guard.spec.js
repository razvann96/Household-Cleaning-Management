import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged } from "firebase/auth";
import { ApiError, get } from "@/api/http.js";
import { authGuard, routes } from "../index.js";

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

function startAs(firebaseUser) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback(firebaseUser));
  });
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  return router;
}

const ANA = { uid: "u1", displayName: "Ana", email: "ana@example.com" };

describe("authGuard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("sends a signed-out user to the sign-in page with the asked-for path", async () => {
    const router = startAs(null);

    await router.push("/rooms");

    expect(router.currentRoute.value.fullPath).toBe("/sign-in?redirect=/rooms");
  });

  it("keeps a signed-in user on the page after a reload", async () => {
    get.mockResolvedValue({ householdIds: ["h1"] });
    const router = startAs(ANA);

    await router.push("/rooms");

    expect(router.currentRoute.value.fullPath).toBe("/rooms");
  });

  it("sends a signed-in user from the sign-in page to today", async () => {
    get.mockResolvedValue({ householdIds: ["h1"] });
    const router = startAs(ANA);

    await router.push("/sign-in");

    expect(router.currentRoute.value.fullPath).toBe("/");
  });
  it("sends a signed-in user without a household to onboarding, and keeps them there", async () => {
    get.mockResolvedValue({ householdIds: [] });
    const router = startAs(ANA);

    await router.push("/rooms");

    expect(get).toHaveBeenCalledWith("/me");
    expect(router.currentRoute.value.fullPath).toBe("/onboarding");

    await router.push("/onboarding?again=1");

    expect(router.currentRoute.value.fullPath).toBe("/onboarding?again=1");
  });

  it("keeps the asked-for page, never onboarding, when the profile request fails", async () => {
    get.mockRejectedValue(new ApiError(500, "boom"));
    const router = startAs(ANA);

    await router.push("/rooms");

    expect(router.currentRoute.value.fullPath).toBe("/rooms");
  });

  it("sends a signed-out visitor of a join link to the sign-in page, which returns to the link", async () => {
    const router = startAs(null);

    await router.push("/join/abc");

    expect(router.currentRoute.value.fullPath).toBe(
      "/sign-in?redirect=/join/abc",
    );
  });

  it("keeps a signed-in user without a household on the join page, not onboarding", async () => {
    get.mockResolvedValue({ householdIds: [] });
    const router = startAs(ANA);

    await router.push("/join/abc");

    expect(router.currentRoute.value.fullPath).toBe("/join/abc");
  });
});
