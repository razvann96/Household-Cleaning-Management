import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { get } from "@/api/http.js";
import en from "@/i18n/locales/pages/en.json";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import enOnboarding from "@/i18n/locales/onboarding/en.json";
import ro from "@/i18n/locales/pages/ro.json";
import SettingsView from "../SettingsView.vue";

vi.mock("@/api/http.js", () => ({ get: vi.fn() }));

// A minimal router for the page's link; the real route table pulls in every store.
function mountWithLocale(locale) {
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: empty },
      { path: "/onboarding", component: empty },
    ],
  });
  return mount(SettingsView, {
    global: { plugins: [createAppI18n(locale), createAppVuetify(), router] },
  });
}

describe("SettingsView", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("shows the checking state, then that the API is working with its uptime", async () => {
    get.mockResolvedValue({ status: "ok", uptimeSeconds: 42 });

    const wrapper = mountWithLocale("en");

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

    const wrapper = mountWithLocale("ro");
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe(
      ro.pages.settings.status.apiUnreachable,
    );
  });
  it("links to onboarding to create a new household", () => {
    get.mockResolvedValue({ status: "ok", uptimeSeconds: 1 });

    const wrapper = mountWithLocale("en");

    const link = wrapper.get('[data-testid="new-household"]');
    expect(link.attributes("href")).toBe("/onboarding");
    expect(link.text()).toBe(enOnboarding.onboarding.newHousehold);
  });
});
