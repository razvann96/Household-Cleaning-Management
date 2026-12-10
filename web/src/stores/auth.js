import { defineStore } from "pinia";
import { ref } from "vue";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { put } from "@/api/http.js";
import { getAppAuth } from "@/firebase.js";
import { forgetThisDevice } from "@/push.js";

// A plain copy: the Firebase User would become a reactive proxy and carries the tokens (SEC-3).
function pickUser({ uid, displayName, email }) {
  return { uid, displayName, email };
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref(null);
  const ready = ref(false); // true once Firebase reported the first auth state
  // Inside the setup function, so each Pinia instance (each test) has its own promise.
  let firstState = null;

  // Idempotent: the listener is registered once, and every caller waits for the same first state.
  function init() {
    firstState ??= new Promise((resolve) => {
      onAuthStateChanged(getAppAuth(), (firebaseUser) => {
        user.value = firebaseUser ? pickUser(firebaseUser) : null;
        ready.value = true;
        resolve();
      });
    });
    return firstState;
  }

  async function signOut() {
    // Before Firebase: the DELETE needs the token (SEC-3). It never rejects and waits 3 s at most,
    // so the sign-out always follows (R11).
    await forgetThisDevice();
    await firebaseSignOut(getAppAuth());
    user.value = null;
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

  return { user, ready, init, signIn, signOut };
});
