import { defineStore } from "pinia";
import { ref } from "vue";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { del, put } from "@/api/http.js";
import { getAppAuth } from "@/firebase.js";
import { forgetThisDevice, unsubscribeThisDevice } from "@/push.js";

// Popup failures the member caused or can retry; shown as one translated reason.
export const POPUP_ERRORS = [
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/popup-blocked",
];

// A plain copy: the Firebase User would become a reactive proxy and carries the tokens (SEC-3).
function pickUser({ uid, displayName, email }) {
  return { uid, displayName, email };
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);
  const ready = ref(false); // true once Firebase reported the first auth state
  // True after a sign-out the user did not ask for: another tab, Firebase or an API 401 (R1, R2).
  const sessionEnded = ref(false);
  const accountDeleted = ref(false); // the member deleted their account: the sign-in page says so
  let leaving = false; // signOut() is running: its sign-out is the button's, not an ended session
  // Inside the setup function, so each Pinia instance (each test) has its own promise.
  let firstState = null;

  // Idempotent: the listener is registered once, and every caller waits for the same first state.
  function init() {
    firstState ??= new Promise((resolve) => {
      onAuthStateChanged(getAppAuth(), (firebaseUser) => {
        // Before `user`, so watchers of `user` already see the flag.
        if (!firebaseUser && user.value && !leaving) {
          sessionEnded.value = true; // another tab, or Firebase ended it (R1)
        }
        if (firebaseUser) {
          sessionEnded.value = false; // a later sign-out with the button shows no notice (R6)
          accountDeleted.value = false;
        }
        user.value = firebaseUser ? pickUser(firebaseUser) : null;
        ready.value = true;
        resolve();
      });
    });
    return firstState;
  }

  async function signOut() {
    leaving = true;
    try {
      // Before Firebase: the DELETE needs the token (SEC-3). It never rejects and waits 3 s at most,
      // so the sign-out always follows (R11).
      await forgetThisDevice();
      await firebaseSignOut(getAppAuth());
      user.value = null;
    } finally {
      leaving = false;
    }
  }

  // The API rejected the token: a local sign-out only, as the DELETE of this device would fail
  // too (R2, R3). Never rejects.
  async function endSession() {
    if (leaving) {
      return; // a 401 from signOut()'s own DELETE: the button path navigates (R6)
    }
    sessionEnded.value = true;
    user.value = null; // at once: concurrent 401s see no user (R4)
    try {
      await firebaseSignOut(getAppAuth());
    } catch {
      // the store is signed out; the next sign-in replaces the Firebase user
    }
  }

  // The popup is the first statement: a popup opened after an await is blocked (R6). Rejects with
  // the Firebase or API error and leaves the member signed in (R7); after the 204 it never rejects.
  async function deleteAccount() {
    const popup = reauthenticateWithPopup(
      getAppAuth().currentUser,
      new GoogleAuthProvider(),
    );
    await popup; // the SDK stores the fresh token: the DELETE carries a new auth_time (D207)
    leaving = true; // a 401 or the listener in the window shows no session-ended notice (R8)
    try {
      await del("/me");
    } catch (error) {
      leaving = false;
      throw error;
    }
    accountDeleted.value = true; // before `user`, so watchers see it (as sessionEnded)
    user.value = null;
    try {
      await unsubscribeThisDevice(); // local only: the API deleted the server copy (R8)
      await firebaseSignOut(getAppAuth());
    } catch {
      // the Auth user is gone; the store is signed out
    } finally {
      leaving = false;
    }
  }

  // The listener sets `user` before the profile exists, so callers wait for this promise, not for `user`.
  async function signIn() {
    await signInWithPopup(getAppAuth(), new GoogleAuthProvider());
    try {
      // Creates or refreshes the profile (auth-api); the server keeps locale only for a new profile (R10).
      // <html lang> is the UI language: only createAppI18n and setLocale write it.
      await put("/me", { locale: document.documentElement.lang });
    } catch (error) {
      // No half-signed-in user without a profile (R3), even when the sign-out fails too.
      try {
        await signOut();
      } catch {
        user.value = null; // the profile error below is the one the caller must see
      }
      throw error;
    }
  }

  return {
    user,
    ready,
    sessionEnded,
    accountDeleted,
    init,
    signIn,
    signOut,
    endSession,
    deleteAccount,
  };
});
