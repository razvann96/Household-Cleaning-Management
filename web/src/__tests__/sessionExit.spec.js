import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { ApiError, get, onApiError } from "@/api/http.js";
import { authGuard, routes } from "@/router/index.js";
import { watchSession } from "@/sessionExit.js";
import { useAuthStore } from "@/stores/auth.js";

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
vi.mock("@/push.js", () => ({ forgetThisDevice: vi.fn() }));

// The real route table and guard, signed in with a household, as in the app.
async function onPage(path) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback({ uid: "u1" }));
  });
  get.mockResolvedValue({ householdIds: ["h1"], currentHouseholdId: "h1" });
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  await router.push(path);
  return router;
}

// The listener App.vue registers; onApiError is mocked, so the test calls it as http.js would.
function apiListenerOf(router) {
  watchSession(router);
  return onApiError.mock.calls[0][0];
}
const unauthorized = () => new ApiError(401, "Unauthorized");

describe("watchSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("signs out once and opens sign-in with the page to return to, for several 401s", async () => {
    const router = await onPage("/history");
    const listener = apiListenerOf(router);
    const replace = vi.spyOn(router, "replace");

    listener(unauthorized(), "/households/h1/history");
    listener(unauthorized(), "/households/h1/rooms");
    listener(unauthorized(), "/me");
    await flushPromises();
    await replace.mock.results[0]?.value; // the lazy sign-in page may still be loading

    expect(firebaseSignOut).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledOnce();
    expect(router.currentRoute.value.fullPath).toBe(
      "/sign-in?redirect=/history",
    );
  });

  it("opens sign-in when Firebase reports the session ended, as from another tab", async () => {
    const router = await onPage("/rooms/r1");
    watchSession(router);
    const authListener = onAuthStateChanged.mock.calls[0][1];
    const replace = vi.spyOn(router, "replace");

    authListener(null);
    await flushPromises();
    await replace.mock.results[0]?.value; // the lazy sign-in page may still be loading

    expect(router.currentRoute.value.fullPath).toBe(
      "/sign-in?redirect=/rooms/r1",
    );
  });

  it("ignores a 401 on the sign-in page and a 401 with no user", async () => {
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push("/sign-in");
    const listener = apiListenerOf(router);
    const auth = useAuthStore();
    const replace = vi.spyOn(router, "replace");

    auth.user = { uid: "u1" }; // signed in to Firebase while PUT /me runs (signIn)
    listener(unauthorized(), "/me");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("sign-in");

    auth.user = null;
    await router.push("/not-a-page"); // outside sign-in, so only the missing user stops it
    listener(unauthorized(), "/me");
    await flushPromises();

    expect(firebaseSignOut).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(auth.sessionEnded).toBe(false);
  });
});
