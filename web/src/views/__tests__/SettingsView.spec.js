import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { get } from "@/api/http.js";
import en from "@/i18n/locales/pages/en.json";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import ro from "@/i18n/locales/pages/ro.json";
import SettingsView from "../SettingsView.vue";

vi.mock("@/api/http.js", () => ({ get: vi.fn() }));

function mountWithLocale(locale) {
  return mount(SettingsView, {
    global: { plugins: [createAppI18n(locale), createAppVuetify()] },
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
});
