import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { ApiError, put } from "@/api/http.js";
import { forgetThisDevice } from "@/push.js";
import { useAuthStore } from "../auth.js";

const fakeAuth = { currentUser: null };
const firebaseUser = {
  uid: "u1",
  displayName: "Ana",
  email: "ana@example.com",
  getIdToken: () => "secret-token",
};

// No real Firebase (TEST-5): the listener reports the test's user in a microtask, as the SDK does.
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/firebase.js", () => ({ getAppAuth: () => fakeAuth }));
vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  put: vi.fn(),
}));
vi.mock("@/push.js", () => ({ forgetThisDevice: vi.fn() }));

function reportUser(userOnStart) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback(userOnStart));
  });
}

describe("auth store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("init resolves on the first auth state with a plain copy of the user", async () => {
    reportUser(firebaseUser);
    const auth = useAuthStore();
    expect(auth.ready).toBe(false);

    await Promise.all([auth.init(), auth.init()]);

    expect(onAuthStateChanged).toHaveBeenCalledOnce();
    expect(auth.ready).toBe(true);
    expect(auth.user).toEqual({
      uid: "u1",
      displayName: "Ana",
      email: "ana@example.com",
    });
  });

  it("signOut signs out of Firebase and clears the user", async () => {
    reportUser(firebaseUser);
    const auth = useAuthStore();
    await auth.init();

    await auth.signOut();

    expect(firebaseSignOut).toHaveBeenCalledWith(fakeAuth);
    expect(auth.user).toBeNull();
  });

  it("signOut removes this device's push subscription before the Firebase sign-out", async () => {
    const auth = useAuthStore();

    await auth.signOut();

    expect(forgetThisDevice).toHaveBeenCalledOnce();
    expect(forgetThisDevice.mock.invocationCallOrder[0]).toBeLessThan(
      firebaseSignOut.mock.invocationCallOrder[0],
    );
  });

  it("signIn opens the Google popup, then creates or refreshes the profile with the UI language", async () => {
    document.documentElement.lang = "en";
    const auth = useAuthStore();

    await auth.signIn();

    expect(signInWithPopup).toHaveBeenCalledWith(fakeAuth, expect.anything());
    expect(put).toHaveBeenCalledWith("/me", { locale: "en" });
    expect(signInWithPopup.mock.invocationCallOrder[0]).toBeLessThan(
      put.mock.invocationCallOrder[0],
    );
    expect(firebaseSignOut).not.toHaveBeenCalled();
  });

  it("signIn signs out again and rejects when the profile request fails", async () => {
    put.mockRejectedValue(new ApiError(500, "boom"));
    const auth = useAuthStore();
    auth.user = { uid: "u1", displayName: "Ana", email: "ana@example.com" };

    await expect(auth.signIn()).rejects.toBeInstanceOf(ApiError);

    expect(firebaseSignOut).toHaveBeenCalledWith(fakeAuth);
    expect(auth.user).toBeNull();
  });

  it("signIn keeps the profile error and clears the user when the sign-out fails too", async () => {
    put.mockRejectedValue(new ApiError(500, "boom"));
    firebaseSignOut.mockRejectedValue(new Error("network"));
    const auth = useAuthStore();
    auth.user = { uid: "u1", displayName: "Ana", email: "ana@example.com" };

    await expect(auth.signIn()).rejects.toBeInstanceOf(ApiError);

    expect(auth.user).toBeNull();
  });
});
