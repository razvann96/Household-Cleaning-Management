import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { onAuthStateChanged, signOut as firebaseSignOut } from "firebase/auth";
import { get } from "@/api/http.js";
import roAuth from "@/i18n/locales/auth/ro.json";
import { createAppI18n } from "@/i18n";
import enCalendar from "@/i18n/locales/calendar/en.json";
import enMembers from "@/i18n/locales/members/en.json";
import enNav from "@/i18n/locales/nav/en.json";
import enPages from "@/i18n/locales/pages/en.json";
import roErrors from "@/i18n/locales/errors/ro.json";
import roCalendar from "@/i18n/locales/calendar/ro.json";
import roMembers from "@/i18n/locales/members/ro.json";
import roNav from "@/i18n/locales/nav/ro.json";
import roOnboarding from "@/i18n/locales/onboarding/ro.json";
import roPages from "@/i18n/locales/pages/ro.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { PALETTES } from "@/theme.js";
import { authGuard, routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import App from "../App.vue";

// ApiError stays real: the stores import it. patch: a switcher with the profile loaded saves the language.
vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
}));
// No real Firebase (TEST-5): mountApp sets the signed-in user in the store directly.
vi.mock("@/firebase.js", () => ({ getAppAuth: () => ({}) }));
// The pages it reaches start live listeners: no real Firestore (TEST-5).
vi.mock("@/householdListener.js");
vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: vi.fn(),
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));

const originalWidth = window.innerWidth;
const ANA = { uid: "u1", displayName: "Ana", email: "ana@example.com" };

// useDisplay() reads window.innerWidth when the plugin is created; jsdom has no layout.
// With guard, the real guard runs, so it loads the profile as in the app; Firebase reports ANA.
// vuetify: a test that reads the theme passes its own instance, created after the width is set.
async function mountApp(
  path = "/",
  width = 1280,
  { guard = false, vuetify } = {},
) {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
  });
  // The navigation is shown only to a signed-in user.
  const pinia = createPinia();
  useAuthStore(pinia).user = ANA;
  const router = createRouter({ history: createMemoryHistory(), routes });
  if (guard) {
    onAuthStateChanged.mockImplementation((_auth, callback) => callback(ANA));
    setActivePinia(pinia); // the guard calls the stores outside a component
    router.beforeEach(authGuard);
  }
  router.push(path);
  await router.isReady();
  const wrapper = mount(App, {
    attachTo: document.body,
    global: {
      plugins: [
        createAppI18n("ro"),
        vuetify ?? createAppVuetify(),
        router,
        pinia,
      ],
    },
  });
  await flushPromises();
  return wrapper;
}

const navLinks = (wrapper, testId) =>
  wrapper.findAll(`[data-testid="${testId}"] a`);

function languageButton(wrapper, code) {
  return wrapper.get(`[role="group"] button[lang="${code}"]`);
}

describe("App shell", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    Object.defineProperty(window, "innerWidth", {
      value: originalWidth,
      configurable: true,
    });
    vi.resetAllMocks();
    localStorage.clear();
    document.documentElement.lang = "";
  });

  it("renders the app inside the Vuetify application wrapper", async () => {
    const wrapper = await mountApp();

    expect(wrapper.find(".v-application").exists()).toBe(true);
    expect(wrapper.find("main").exists()).toBe(true);
  });

  it("shows a sidebar with the six links on a wide screen, and no bottom navigation", async () => {
    const wrapper = await mountApp("/", 1280);

    expect(navLinks(wrapper, "sidebar")).toHaveLength(6);
    expect(wrapper.find('[data-testid="bottom-nav"]').exists()).toBe(false);
  });

  it("shows a bottom navigation with the five links on a phone, and no sidebar", async () => {
    const wrapper = await mountApp("/", 360);

    expect(navLinks(wrapper, "bottom-nav")).toHaveLength(5);
    expect(wrapper.find('[data-testid="sidebar"]').exists()).toBe(false);
  });

  it.each([
    ["/rooms", roNav.nav.rooms],
    ["/rooms/a", roNav.nav.rooms],
    ["/chores", roNav.nav.chores],
  ])(
    "on %s marks only that page's link, and gives every link an icon and a label",
    async (path, label) => {
      const wrapper = await mountApp(path);
      const links = navLinks(wrapper, "sidebar");

      const current = links.filter(
        (l) => l.attributes("aria-current") === "page",
      );
      expect(current).toHaveLength(1);
      expect(current[0].text()).toBe(label);
      for (const link of links) {
        expect(link.find("svg").exists()).toBe(true);
        expect(link.text()).not.toBe("");
      }
    },
  );

  it("marks only Rooms in the bottom navigation on a Room page", async () => {
    get.mockRejectedValue(new Error("Network request failed"));
    const wrapper = await mountApp("/rooms/a", 360);

    const current = navLinks(wrapper, "bottom-nav").filter(
      (l) => l.attributes("aria-current") === "page",
    );
    expect(current).toHaveLength(1);
    expect(current[0].text()).toBe(roNav.nav.rooms);
  });

  it.each([
    ["/", roPages.pages.today.title],
    ["/rooms", roPages.pages.rooms.title],
    ["/chores", roPages.pages.chores.title],
    ["/history", roPages.pages.history.title],
    ["/settings", roPages.pages.settings.title],
  ])("shows the page title of %s as the heading", async (path, title) => {
    get.mockRejectedValue(new Error("Network request failed"));
    const wrapper = await mountApp(path);

    expect(wrapper.get("h1").text()).toBe(title);
  });

  it("shows the removed-member notice in Romanian, and in English after switching", async () => {
    const wrapper = await mountApp("/rooms");
    const notice = () =>
      document.body.querySelector('[data-testid="removed-notice"]');
    expect(notice()?.textContent ?? "").not.toContain(
      roMembers.members.removedNotice,
    );

    useHouseholdStore().showRemovedNotice();
    await flushPromises();
    expect(notice().textContent).toContain(roMembers.members.removedNotice);

    await languageButton(wrapper, "en").trigger("click");
    expect(notice().textContent).toContain(enMembers.members.removedNotice);
  });

  it("shows the not-found page for an unknown path, with a way back and the navigation", async () => {
    const wrapper = await mountApp("/nope");

    expect(wrapper.get("h1").text()).toBe(roPages.pages.notFound.title);
    expect(wrapper.text()).toContain(roPages.pages.notFound.message);
    expect(wrapper.find('main a[href="/"]').exists()).toBe(true);
    expect(navLinks(wrapper, "sidebar")).toHaveLength(6);
  });

  it("switches the navigation, the page title and the html lang between Romanian and English", async () => {
    const wrapper = await mountApp("/rooms");
    const labels = () => navLinks(wrapper, "sidebar").map((l) => l.text());

    expect(labels()).toEqual([
      roNav.nav.today,
      roNav.nav.rooms,
      roNav.nav.chores,
      roCalendar.calendar.title,
      roNav.nav.history,
      roNav.nav.settings,
    ]);

    await languageButton(wrapper, "en").trigger("click");

    expect(labels()).toEqual([
      enNav.nav.today,
      enNav.nav.rooms,
      enNav.nav.chores,
      enCalendar.calendar.title,
      enNav.nav.history,
      enNav.nav.settings,
    ]);
    expect(wrapper.get("h1").text()).toBe(enPages.pages.rooms.title);
    expect(document.documentElement.lang).toBe("en");
    expect(wrapper.text()).not.toMatch(/\b(nav|pages|states)\.\w+/);

    await languageButton(wrapper, "ro").trigger("click");

    expect(wrapper.get("h1").text()).toBe(roPages.pages.rooms.title);
    expect(document.documentElement.lang).toBe("ro");
  });

  it("applies the profile's language once the guard loads it, over the saved choice", async () => {
    localStorage.setItem("household-cleaning.locale", "ro");
    get.mockImplementation(async (path) =>
      path === "/me" ? { householdIds: ["h1"], locale: "en" } : [],
    );

    const wrapper = await mountApp("/rooms", 1280, { guard: true });

    expect(navLinks(wrapper, "sidebar").map((l) => l.text())).toEqual([
      enNav.nav.today,
      enNav.nav.rooms,
      enNav.nav.chores,
      enCalendar.calendar.title,
      enNav.nav.history,
      enNav.nav.settings,
    ]);
    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("household-cleaning.locale")).toBe("en");
  });

  it("applies the profile's theme once the guard loads it", async () => {
    get.mockImplementation(async (path) =>
      path === "/me"
        ? {
            householdIds: ["h1"],
            locale: "ro",
            theme: { palette: "sage", mode: "dark" },
          }
        : [],
    );
    const vuetify = createAppVuetify();

    await mountApp("/rooms", 1280, { guard: true, vuetify });

    expect(vuetify.theme.global.name.value).toBe("dark");
    expect(vuetify.theme.current.value.colors.primary).toBe(
      PALETTES.sage.dark.colors.primary,
    );
  });

  it("applies the profile's language again when the same user signs in after choosing Romanian on the sign-in page", async () => {
    get.mockImplementation(async (path) =>
      path === "/me" ? { householdIds: ["h1"], locale: "en" } : [],
    );
    const wrapper = await mountApp("/rooms", 1280, { guard: true });
    const router = wrapper.vm.$router;
    expect(document.documentElement.lang).toBe("en");

    await wrapper.get('[data-testid="sign-out"]').trigger("click");
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe("sign-in"),
    );
    await flushPromises();
    await languageButton(wrapper, "ro").trigger("click");
    expect(document.documentElement.lang).toBe("ro");

    // What signIn leaves behind: the same user in the store, then SignInView navigates on.
    useAuthStore().user = ANA;
    await router.push("/rooms");
    await flushPromises();

    expect(get.mock.calls.filter(([path]) => path === "/me")).toHaveLength(2);
    expect(document.documentElement.lang).toBe("en");
    expect(wrapper.get("h1").text()).toBe(enPages.pages.rooms.title);
  });

  it("shows the signed-in user's name, and signing out lands on the sign-in page without the navigation", async () => {
    const wrapper = await mountApp("/rooms");
    const router = wrapper.vm.$router;

    expect(wrapper.get('[data-testid="sidebar"]').text()).toContain("Ana");

    await wrapper.get('[data-testid="sign-out"]').trigger("click");
    // The sign-in page is loaded lazily, after more than one microtask round.
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe("sign-in"),
    );
    await flushPromises();
    expect(wrapper.find('[data-testid="sidebar"]').exists()).toBe(false);
    expect(wrapper.get("h1").text()).toBe(roAuth.auth.title);
    // A sign-out the user asked for: no page to return to and no ended-session notice (R6).
    expect(router.currentRoute.value.query).toEqual({});
    expect(wrapper.find('[data-testid="session-ended"]').exists()).toBe(false);
  });

  it("keeps the user on the page and shows a translated message when signing out fails", async () => {
    firebaseSignOut.mockRejectedValue(new Error("network"));
    const wrapper = await mountApp("/rooms");
    const router = wrapper.vm.$router;

    await wrapper.get('[data-testid="sign-out"]').trigger("click");
    await flushPromises();

    // The snackbar is teleported out of the wrapper, into the document body.
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(roAuth.auth.error.signOut),
    );
    expect(router.currentRoute.value.name).toBe("rooms");
    expect(wrapper.get('[data-testid="sidebar"]').text()).toContain("Ana");
  });
  it("shows the profile error with a retry instead of the page, and the page once the retry loads the profile", async () => {
    get.mockImplementation(async (path) =>
      path === "/me" ? { householdIds: ["h1"] } : [],
    );
    const wrapper = await mountApp("/rooms");
    // mount() made the app's Pinia the active one.
    useHouseholdStore().state = "error";
    await flushPromises();

    // No status was set: the reason is the server one.
    expect(wrapper.get('[role="alert"]').text()).toBe(
      `${roOnboarding.onboarding.profileError} ${roErrors.errors.server}`,
    );
    expect(wrapper.find("h1").exists()).toBe(false);
    expect(navLinks(wrapper, "sidebar")).toHaveLength(6);

    await wrapper.get('[data-testid="profile-retry"]').trigger("click");
    await flushPromises();

    expect(get).toHaveBeenCalledWith("/me");
    expect(wrapper.find('[data-testid="profile-retry"]').exists()).toBe(false);
    expect(wrapper.get("h1").text()).toBe(roPages.pages.rooms.title);
  });

  it("keeps the profile error while a reload after the error is pending, until a navigation ends with the profile loaded", async () => {
    let resolveMe;
    get.mockImplementation((path) =>
      path === "/me"
        ? new Promise((resolve) => {
            resolveMe = resolve;
          })
        : Promise.resolve([]),
    );
    const wrapper = await mountApp("/rooms");
    const router = wrapper.vm.$router;
    const household = useHouseholdStore();
    household.state = "error";
    await flushPromises();

    // What the guard does on a navigation link: the store becomes "loading".
    const reload = household.ensureLoaded(ANA.uid);
    await flushPromises();
    expect(household.state).toBe("loading");
    expect(wrapper.find('[data-testid="profile-retry"]').exists()).toBe(true);
    expect(wrapper.find("h1").exists()).toBe(false);

    resolveMe({ householdIds: ["h1"] });
    await reload;
    await flushPromises();
    expect(wrapper.find("h1").exists()).toBe(false);

    await router.push("/settings");
    await flushPromises();
    expect(wrapper.find('[data-testid="profile-retry"]').exists()).toBe(false);
    expect(wrapper.get("h1").text()).toBe(roPages.pages.settings.title);
  });
});
