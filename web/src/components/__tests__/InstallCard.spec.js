import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/install/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useInstallStore } from "@/stores/install.js";
import InstallCard from "../InstallCard.vue";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

const fakePromptEvent = () => ({ preventDefault: vi.fn(), prompt: vi.fn() });

// The store reads the environment when it is created: a test sets it up before calling this.
function mountCard({ promptEvent = null } = {}) {
  const pinia = createPinia();
  useInstallStore(pinia).promptEvent = promptEvent;
  return mount(InstallCard, {
    global: { plugins: [createAppI18n("en"), createAppVuetify(), pinia] },
  });
}

describe("InstallCard", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    // Assigned directly, not with vi.stubGlobal: unstubAllGlobals would also drop the setup's stubs.
    delete window.matchMedia;
  });

  it("offers the browser's install dialog once, with its own button", async () => {
    const event = fakePromptEvent();
    const wrapper = mountCard({ promptEvent: event });

    const button = wrapper.get('[data-testid="install-button"]');
    expect(button.text()).toBe(en.install.button);
    await button.trigger("click");

    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(wrapper.find('[data-testid="install-button"]').exists()).toBe(false);
  });

  it("shows the Add to Home Screen steps on an iPhone", () => {
    vi.spyOn(Navigator.prototype, "userAgent", "get").mockReturnValue(IPHONE);
    const wrapper = mountCard();

    const steps = wrapper.get('[data-testid="install-ios-steps"]');
    expect(steps.text()).toContain(en.install.ios.share);
    expect(steps.text()).toContain(en.install.ios.add);
    expect(wrapper.find('[data-testid="install-button"]').exists()).toBe(false);
  });

  it("shows nothing when the app already runs installed", () => {
    window.matchMedia = () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    });
    const wrapper = mountCard({ promptEvent: fakePromptEvent() });

    expect(wrapper.find('[data-testid="install-card"]').exists()).toBe(false);
  });
});
