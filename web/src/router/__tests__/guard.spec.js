import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged } from "firebase/auth";
import { authGuard, routes, safeRedirect } from "../index.js";

// No real Firebase (TEST-5): the listener reports the test's user in a microtask.
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/firebase.js", () => ({ getAppAuth: () => ({}) }));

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
    const router = startAs(ANA);

    await router.push("/rooms");

    expect(router.currentRoute.value.fullPath).toBe("/rooms");
  });

  it("sends a signed-in user from the sign-in page to today", async () => {
    const router = startAs(ANA);

    await router.push("/sign-in");

    expect(router.currentRoute.value.fullPath).toBe("/");
  });
});

describe("safeRedirect", () => {
  it("keeps an internal path", () => {
    expect(safeRedirect("/rooms")).toBe("/rooms");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "https://evil.example",
    ["/a"],
    undefined,
  ])("replaces %j with /", (value) => {
    expect(safeRedirect(value)).toBe("/");
  });
});
