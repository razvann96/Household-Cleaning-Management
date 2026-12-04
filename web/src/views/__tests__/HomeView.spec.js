import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { get } from "@/api/http.js";
import en from "@/i18n/locales/home/en.json";
import { createAppI18n } from "@/i18n";
import ro from "@/i18n/locales/home/ro.json";
import HomeView from "../HomeView.vue";

vi.mock("@/api/http.js", () => ({ get: vi.fn() }));

function mountWithLocale(locale) {
  return mount(HomeView, { global: { plugins: [createAppI18n(locale)] } });
}

describe("HomeView", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("shows the checking state, then that the API is working with its uptime", async () => {
    get.mockResolvedValue({ status: "ok", uptimeSeconds: 42 });

    const wrapper = mountWithLocale("en");

    expect(get).toHaveBeenCalledWith("/health");
    expect(wrapper.get('[role="status"]').text()).toBe(en.home.checking);

    await flushPromises();

    const status = wrapper.get('[role="status"]').text();
    expect(status).toContain(en.home.apiWorking);
    expect(status).toContain("Up for 42 s");
  });

  it("shows in Romanian that the API is unreachable when the request fails", async () => {
    get.mockRejectedValue(new Error("Network request failed"));

    const wrapper = mountWithLocale("ro");
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe(ro.home.apiUnreachable);
  });
});
