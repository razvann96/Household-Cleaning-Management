import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { ApiError, del, put } from "@/api/http.js";
import { forgetThisDevice, unsubscribeThisDevice } from "@/push.js";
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
  reauthenticateWithPopup: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/firebase.js", () => ({ getAppAuth: () => fakeAuth }));
vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  put: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@/push.js", () => ({
  forgetThisDevice: vi.fn(),
  unsubscribeThisDevice: vi.fn(),
}));

function reportUser(userOnStart) {
  onAuthStateChanged.mockImplementation((_, callback) => {
    queueMicrotask(() => callback(userOnStart));
  });
}

// The listener the store registered, to report later auth states as Firebase would.
async function signedInWithListener() {
  reportUser(firebaseUser);
  const auth = useAuthStore();
  await auth.init();
  return { auth, listener: onAuthStateChanged.mock.calls[0][1] };
}

describe("auth store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fakeAuth.currentUser = null;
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

  it("marks a sign-out it did not ask for as an ended session, and clears the mark at the next sign-in", async () => {
    const { auth, listener } = await signedInWithListener();

    listener(null);

    expect(auth.sessionEnded).toBe(true);
    expect(auth.user).toBeNull();

    listener(firebaseUser);

    expect(auth.sessionEnded).toBe(false);
  });

  it("signOut does not mark an ended session when Firebase reports the sign-out before it resolves", async () => {
    const { auth, listener } = await signedInWithListener();
    firebaseSignOut.mockImplementation(async () => listener(null));

    await auth.signOut();

    expect(auth.user).toBeNull();
    expect(auth.sessionEnded).toBe(false);
  });

  it("endSession signs out of Firebase only, without removing this device", async () => {
    const { auth } = await signedInWithListener();

    await auth.endSession();

    expect(firebaseSignOut).toHaveBeenCalledWith(fakeAuth);
    expect(forgetThisDevice).not.toHaveBeenCalled();
    expect(auth.user).toBeNull();
    expect(auth.sessionEnded).toBe(true);
  });

  it("ignores a 401 from signOut's own device removal", async () => {
    const { auth } = await signedInWithListener();
    forgetThisDevice.mockImplementation(() => auth.endSession());

    await auth.signOut();

    expect(auth.sessionEnded).toBe(false);
    expect(firebaseSignOut).toHaveBeenCalledOnce();
  });

  describe("deleteAccount", () => {
    it("opens the Google popup before any await, then deletes the account", async () => {
      const { auth } = await signedInWithListener();
      fakeAuth.currentUser = firebaseUser;

      const deleting = auth.deleteAccount();

      expect(reauthenticateWithPopup).toHaveBeenCalledWith(
        firebaseUser,
        expect.anything(),
      );
      expect(del).not.toHaveBeenCalled();
      await deleting;
      expect(del).toHaveBeenCalledExactlyOnceWith("/me");
    });

    it("rejects and keeps the member signed in when the popup is closed", async () => {
      const { auth } = await signedInWithListener();
      reauthenticateWithPopup.mockRejectedValue({
        code: "auth/popup-closed-by-user",
      });

      await expect(auth.deleteAccount()).rejects.toEqual({
        code: "auth/popup-closed-by-user",
      });

      expect(del).not.toHaveBeenCalled();
      expect(auth.user).toEqual(expect.objectContaining({ uid: "u1" }));
      expect(firebaseSignOut).not.toHaveBeenCalled();
    });

    it("after the 204 signs out locally with the deleted notice, never the session-ended one", async () => {
      const { auth, listener } = await signedInWithListener();
      // A 401 while the DELETE is pending, then Firebase reporting the sign-out.
      del.mockImplementation(async () => auth.endSession());
      firebaseSignOut.mockImplementation(async () => listener(null));

      await auth.deleteAccount();

      expect(auth.user).toBeNull();
      expect(auth.accountDeleted).toBe(true);
      expect(auth.sessionEnded).toBe(false);
      expect(unsubscribeThisDevice).toHaveBeenCalledOnce();
      expect(forgetThisDevice).not.toHaveBeenCalled();
      expect(firebaseSignOut).toHaveBeenCalledOnce();
    });
  });
});
