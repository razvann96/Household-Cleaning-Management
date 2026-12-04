import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enCommon from "@/i18n/locales/common/en.json";
import enHome from "@/i18n/locales/home/en.json";
import roHome from "@/i18n/locales/home/ro.json";
import HomeView from "@/views/HomeView.vue";
import App from "../App.vue";

vi.mock("@/api/http.js", () => ({ get: vi.fn() }));

async function mountApp() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: HomeView }],
  });
  router.push("/");
  await router.isReady();
  const wrapper = mount(App, {
    global: { plugins: [createAppI18n("ro"), router] },
  });
  await flushPromises();
  return wrapper;
}

function languageButton(wrapper, code) {
  return wrapper.get(`[role="group"] button[lang="${code}"]`);
}

describe("App", () => {
  afterEach(() => {
    vi.resetAllMocks();
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.lang = "";
  });

  it("switches the page between Romanian and English from the language switcher", async () => {
    get.mockRejectedValue(new Error("Network request failed"));
    const wrapper = await mountApp();
    const status = () => wrapper.get('[role="status"]').text();

    expect(status()).toBe(roHome.home.apiUnreachable);

    await languageButton(wrapper, "en").trigger("click");

    expect(status()).toBe(enHome.home.apiUnreachable);
    expect(wrapper.get('[role="group"]').attributes("aria-label")).toBe(
      enCommon.common.language,
    );
    expect(languageButton(wrapper, "en").attributes("aria-pressed")).toBe(
      "true",
    );
    expect(languageButton(wrapper, "ro").attributes("aria-pressed")).toBe(
      "false",
    );
    expect(document.documentElement.lang).toBe("en");

    await languageButton(wrapper, "ro").trigger("click");

    expect(status()).toBe(roHome.home.apiUnreachable);
    expect(languageButton(wrapper, "ro").attributes("aria-pressed")).toBe(
      "true",
    );
    expect(document.documentElement.lang).toBe("ro");
  });
});
