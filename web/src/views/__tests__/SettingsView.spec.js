import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get, patch } from "@/api/http.js";
import enErrors from "@/i18n/locales/errors/en.json";
import enMembers from "@/i18n/locales/members/en.json";
import en from "@/i18n/locales/pages/en.json";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import enOnboarding from "@/i18n/locales/onboarding/en.json";
import ro from "@/i18n/locales/pages/ro.json";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useInstallStore } from "@/stores/install.js";
import SettingsView from "../SettingsView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
}));

const text = en.pages.settings.preferences;

// A minimal router for the page's link; the real route table pulls in every store. The household
// store starts as the guard leaves it: loaded, with the given profile, or in the given state.
function mountWithLocale(
  locale,
  { profile = { locale: "ro" }, state = "loaded", householdIds = [] } = {},
) {
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: empty },
      { path: "/onboarding", component: empty },
    ],
  });
  const pinia = createPinia();
  useAuthStore(pinia).user = { uid: "u1" };
  const household = useHouseholdStore(pinia);
  household.profile = state === "loaded" ? profile : null;
  household.state = state;
  household.householdIds = householdIds;
  const wrapper = mount(SettingsView, {
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
    },
  });
  return { wrapper, household, pinia };
}

const healthOk = (path) =>
  path === "/health"
    ? Promise.resolve({ status: "ok", uptimeSeconds: 1 })
    : Promise.reject(new ApiError(500, "unexpected"));

describe("SettingsView", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("shows the checking state, then that the API is working with its uptime", async () => {
    get.mockResolvedValue({ status: "ok", uptimeSeconds: 42 });

    const { wrapper } = mountWithLocale("en");

    expect(get).toHaveBeenCalledWith("/health");
    expect(wrapper.get('[role="status"]').text()).toBe(
      en.pages.settings.status.checking,
    );

    await flushPromises();

    const status = wrapper.get('[role="status"]').text();
    expect(status).toContain(en.pages.settings.status.apiWorking);
    expect(status).toContain("Up for 42 s");
  });

  it("shows in Romanian that the API is unreachable when the request fails", async () => {
    get.mockRejectedValue(new Error("Network request failed"));

    const { wrapper } = mountWithLocale("ro");
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe(
      ro.pages.settings.status.apiUnreachable,
    );
  });
  it("links to onboarding to create a new household", () => {
    get.mockResolvedValue({ status: "ok", uptimeSeconds: 1 });

    const { wrapper } = mountWithLocale("en");

    const link = wrapper.get('[data-testid="new-household"]');
    expect(link.attributes("href")).toBe("/onboarding");
    expect(link.text()).toBe(enOnboarding.onboarding.newHousehold);
  });

  it("shows the install card in an App section only when the browser can install the app", async () => {
    get.mockImplementation(healthOk);

    // jsdom: not standalone, not iOS, no install prompt yet.
    const { wrapper, pinia } = mountWithLocale("en");
    expect(wrapper.find('[data-testid="app-section"]').exists()).toBe(false);

    useInstallStore(pinia).promptEvent = { prompt: vi.fn() };
    await flushPromises();

    expect(
      wrapper
        .get('[data-testid="app-section"]')
        .find('[data-testid="install-card"]')
        .exists(),
    ).toBe(true);
  });

  it("shows the members of the current household before the invites", async () => {
    get.mockImplementation((path) =>
      path === "/households/h1"
        ? Promise.resolve({ members: { u1: { name: "Ana", role: "owner" } } })
        : healthOk(path),
    );
    const { wrapper } = mountWithLocale("en", { householdIds: ["h1"] });
    await flushPromises();

    const members = wrapper.get('[data-testid="members"]');
    expect(members.text()).toContain(enMembers.members.title);
    expect(members.get('[data-testid="member-u1"]').text()).toContain("Ana");
    const sections = wrapper
      .findAll("section")
      .map((s) => s.attributes("data-testid"));
    expect(sections.indexOf("members")).toBeLessThan(
      sections.indexOf("invites"),
    );
  });

  it("shows seven available days with 30 minutes without a budget, and saves Sunday off with the budget only in one PATCH", async () => {
    get.mockImplementation(healthOk);
    const { wrapper } = mountWithLocale("en");
    await flushPromises();

    const rows = wrapper.findAll('[data-testid^="day-"]');
    expect(rows.map((row) => row.find(".day-name").text())).toEqual([
      text.days.mon,
      text.days.tue,
      text.days.wed,
      text.days.thu,
      text.days.fri,
      text.days.sat,
      text.days.sun,
    ]);
    for (const row of rows) {
      expect(row.get('input[type="checkbox"]').element.checked).toBe(true);
      expect(row.get('input[type="number"]').element.value).toBe("30");
    }

    patch.mockResolvedValue({
      locale: "ro",
      timeBudget: {
        sun: 0,
        mon: 30,
        tue: 30,
        wed: 30,
        thu: 30,
        fri: 30,
        sat: 30,
      },
    });
    const preferences = wrapper.get('[data-testid="preferences"]');
    expect(preferences.find('[data-testid="digest-time"]').exists()).toBe(
      false,
    );
    await wrapper.get('[data-testid="available-sun"] input').setValue(false);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/me", {
      timeBudget: {
        sun: 0,
        mon: 30,
        tue: 30,
        wed: 30,
        thu: 30,
        fri: 30,
        sat: 30,
      },
    });
    expect(wrapper.get('[data-testid="saved"]').text()).toBe(text.saved);
    expect(
      wrapper.get('[data-testid="available-sun"] input').element.checked,
    ).toBe(false);
  });

  it("sends nothing for 700 minutes and shows the API's timeBudget error with the entered values kept", async () => {
    get.mockImplementation(healthOk);
    const { wrapper } = mountWithLocale("en");
    await flushPromises();

    await wrapper.get('[data-testid="minutes-tue"] input').setValue("700");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(patch).not.toHaveBeenCalled();
    expect(wrapper.get('[data-testid="day-tue"]').text()).toContain(
      text.errors.minutes,
    );

    patch.mockRejectedValue(
      new ApiError(400, "Invalid profile", { timeBudget: "Give a budget" }),
    );
    await wrapper.get('[data-testid="minutes-tue"] input').setValue("45");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(patch).toHaveBeenCalledTimes(1);
    expect(wrapper.get('[data-testid="budget-error"]').text()).toBe(
      text.errors.timeBudget,
    );
    expect(wrapper.get('[data-testid="minutes-tue"] input').element.value).toBe(
      "45",
    );
  });

  it("checks a minutes field on blur without sending, and keeps the other days' errors", async () => {
    get.mockImplementation(healthOk);
    const { wrapper } = mountWithLocale("en");
    await flushPromises();
    const minutes = (day) =>
      wrapper.get(`[data-testid="minutes-${day}"] input`);
    const row = (day) => wrapper.get(`[data-testid="day-${day}"]`).text();

    await minutes("tue").setValue("601");
    await minutes("tue").trigger("blur");
    expect(row("tue")).toContain(text.errors.minutes);
    expect(patch).not.toHaveBeenCalled();

    // R4: a valid blur on Tuesday leaves Monday's error from Save alone.
    await minutes("tue").setValue("45");
    await minutes("mon").setValue("700");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    await minutes("tue").trigger("blur");
    expect(row("mon")).toContain(text.errors.minutes);
    expect(row("tue")).not.toContain(text.errors.minutes);

    // R7: typing keeps the error until blur.
    await minutes("mon").setValue("30");
    expect(row("mon")).toContain(text.errors.minutes);
    await minutes("mon").trigger("blur");
    expect(row("mon")).not.toContain(text.errors.minutes);
  });

  it("keeps unsaved edits in the digest form across a preferences save, and unsaved minutes across a digest save", async () => {
    get.mockImplementation(healthOk);
    const { wrapper } = mountWithLocale("en");
    await flushPromises();
    const digestTime = () =>
      wrapper.get(
        '[data-testid="digest-schedule"] [data-testid="digest-time"] input',
      );
    const minutesTue = () => wrapper.get('[data-testid="minutes-tue"] input');

    patch.mockResolvedValueOnce({
      locale: "ro",
      timeBudget: {
        sun: 30,
        mon: 30,
        tue: 45,
        wed: 30,
        thu: 30,
        fri: 30,
        sat: 30,
      },
    });
    await digestTime().setValue("06:15");
    await minutesTue().setValue("45");
    await wrapper.get('[data-testid="preferences"] form').trigger("submit");
    await flushPromises();

    expect(wrapper.get('[data-testid="saved"]').exists()).toBe(true);
    expect(digestTime().element.value).toBe("06:15");

    patch.mockResolvedValueOnce({
      locale: "ro",
      timeBudget: {
        sun: 30,
        mon: 30,
        tue: 45,
        wed: 30,
        thu: 30,
        fri: 30,
        sat: 30,
      },
      digestTime: "06:15",
    });
    await minutesTue().setValue("50");
    await wrapper.get('[data-testid="digest-schedule"]').trigger("submit");
    await flushPromises();

    expect(patch).toHaveBeenLastCalledWith("/me", {
      digestTime: "06:15",
      quietHours: null,
    });
    expect(wrapper.get('[data-testid="digest-saved"]').exists()).toBe(true);
    expect(minutesTue().element.value).toBe("50");
  });

  it("says why the preferences could not be saved: a 401 shows the session reason", async () => {
    get.mockImplementation(healthOk);
    patch.mockRejectedValue(new ApiError(401, "Unauthorized"));
    const { wrapper } = mountWithLocale("en");
    await flushPromises();

    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.get('[data-testid="save-error"]').text()).toBe(
      `${text.saveError} ${enErrors.errors.session}`,
    );
  });

  it("shows the load error with Retry and no form when the profile failed; Retry loads it; the status follows", async () => {
    get.mockImplementation((path) =>
      path === "/me"
        ? Promise.resolve({ householdIds: [], locale: "ro" })
        : healthOk(path),
    );
    const { wrapper } = mountWithLocale("en", { state: "error" });
    await flushPromises();

    const preferences = wrapper.get('[data-testid="preferences"]');
    expect(preferences.text()).toContain(text.loadError);
    expect(preferences.find("form").exists()).toBe(false);
    // No away section without a profile: it would say "No away period" (vacation-mode-ui).
    expect(wrapper.find('[data-testid="away"]').exists()).toBe(false);
    const sections = wrapper
      .findAll("section")
      .map((s) => s.attributes("data-testid"));
    expect(sections.indexOf("preferences")).toBeLessThan(
      sections.indexOf("system-status"),
    );

    await wrapper.get('[data-testid="preferences-retry"]').trigger("click");
    await flushPromises();

    expect(get).toHaveBeenCalledWith("/me");
    expect(wrapper.find("form").exists()).toBe(true);
    expect(wrapper.find('[data-testid="away"]').exists()).toBe(true);
  });
});
