import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";
import { RouterView, createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged, signInWithPopup } from "firebase/auth";
import { ApiError, get, put } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enAccount from "@/i18n/locales/account/en.json";
import en from "@/i18n/locales/auth/en.json";
import enErrors from "@/i18n/locales/errors/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { authGuard, routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";

const ANA = { uid: "u1", displayName: "Ana", email: "ana@example.com" };

// No real Firebase (TEST-5). The store's user is set only by the auth state listener, so the
// fake popup reports the signed-in user to the stored listener, as the SDK does; otherwise
// the guard would send the redirect back to the sign-in page.
let authListener;
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@/firebase.js", () => ({ getAppAuth: () => ({}) }));
// The pages it reaches start live listeners: no real Firestore (TEST-5).
vi.mock("@/householdListener.js");
vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  put: vi.fn(),
}));

async function mountAt(path) {
  // Active before the first navigation: the guard uses the auth store, as after app.use(pinia) in main.js.
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.beforeEach(authGuard);
  router.push(path);
  await router.isReady();
  const wrapper = mount(
    // Through RouterView, so the test sees the navigation to the redirect.
    { render: () => h(RouterView) },
    {
      attachTo: document.body,
      global: {
        plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
      },
    },
  );
  await flushPromises();
  return { wrapper, router };
}

const clickSignIn = (wrapper) =>
  wrapper.get('[data-testid="google-sign-in"]').trigger("click");

describe("SignInView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    onAuthStateChanged.mockImplementation((_, callback) => {
      authListener = callback;
      queueMicrotask(() => callback(null));
    });
    // The guard reads the profile: with a household it keeps the redirect, and the rooms page gets an empty list.
    get.mockImplementation(async (path) =>
      path === "/me" ? { householdIds: ["h1"] } : [],
    );
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("lands on the asked-for page after a successful sign-in", async () => {
    signInWithPopup.mockImplementation(async () => authListener(ANA));
    put.mockResolvedValue({});
    const { wrapper, router } = await mountAt("/sign-in?redirect=/rooms");

    await clickSignIn(wrapper);
    await flushPromises();

    expect(put).toHaveBeenCalledWith("/me", { locale: "en" });
    // The rooms page is loaded lazily: its first import can take about 2 s on a
    // cold start, past waitFor's 1 s default; the test timeout leaves room for it.
    await vi.waitFor(
      () => expect(router.currentRoute.value.fullPath).toBe("/rooms"),
      { timeout: 10000 },
    );
  }, 15000);

  it("shows a translated error and stays when the Google window is closed", async () => {
    signInWithPopup.mockRejectedValue({ code: "auth/popup-closed-by-user" });
    const { wrapper, router } = await mountAt("/sign-in?redirect=/rooms");

    await clickSignIn(wrapper);
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(en.auth.error.popup);
    expect(router.currentRoute.value.path).toBe("/sign-in");
  });

  it("shows the profile error with its reason, not the API message, and stays when the profile request fails", async () => {
    signInWithPopup.mockImplementation(async () => authListener(ANA));
    put.mockRejectedValue(new ApiError(500, "Firestore exploded"));
    const { wrapper, router } = await mountAt("/sign-in?redirect=/rooms");

    await clickSignIn(wrapper);
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      `${en.auth.error.profile} ${enErrors.errors.server}`,
    );
    expect(wrapper.text()).not.toContain("Firestore exploded");
    expect(router.currentRoute.value.path).toBe("/sign-in");
  });

  it("shows the signed-out notice only after a sign-out the user did not ask for", async () => {
    const { wrapper } = await mountAt("/sign-in");
    expect(wrapper.find('[data-testid="session-ended"]').exists()).toBe(false);

    useAuthStore().sessionEnded = true;
    await flushPromises();

    expect(wrapper.get('[data-testid="session-ended"]').text()).toBe(
      en.auth.sessionEnded,
    );
  });

  it("after an account delete shows the deleted notice, not the signed-out one", async () => {
    const { wrapper } = await mountAt("/sign-in");

    useAuthStore().accountDeleted = true;
    await flushPromises();

    expect(wrapper.get('[data-testid="account-deleted"]').text()).toBe(
      enAccount.account.deleted,
    );
    expect(wrapper.find('[data-testid="session-ended"]').exists()).toBe(false);
  });
});
