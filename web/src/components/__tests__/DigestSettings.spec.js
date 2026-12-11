import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/pages/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { enablePush, pushRegistration, saveSubscription } from "@/push.js";
import { useHouseholdStore } from "@/stores/household.js";
import DigestSettings from "../DigestSettings.vue";

// The Push API edge is tested in push.spec.js; here only the section's behavior.
vi.mock("@/push.js", () => ({
  pushRegistration: vi.fn(),
  saveSubscription: vi.fn(),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
}));

const texts = en.pages.settings.notifications;
const subscription = { endpoint: "https://push.example/abc" };

function registrationWith(current) {
  return {
    pushManager: { getSubscription: vi.fn().mockResolvedValue(current) },
  };
}

// The household store in the given state; "idle" (no profile) keeps the schedule form out.
async function mountSection(state = "idle") {
  const pinia = createPinia();
  const household = useHouseholdStore(pinia);
  household.state = state;
  household.profile = state === "loaded" ? { locale: "ro" } : null;
  const wrapper = mount(DigestSettings, {
    global: { plugins: [createAppI18n("en"), createAppVuetify(), pinia] },
  });
  await flushPromises();
  return wrapper;
}

const switchInput = (wrapper) =>
  wrapper.get('[data-testid="push-switch"] input');

describe("DigestSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows the switch on for a subscribed device and saves the subscription again", async () => {
    pushRegistration.mockResolvedValue(registrationWith(subscription));
    saveSubscription.mockResolvedValue({ id: "abc" });

    const wrapper = await mountSection();

    expect(switchInput(wrapper).element.checked).toBe(true);
    expect(saveSubscription).toHaveBeenCalledWith(subscription);
    expect(wrapper.find('[data-testid="push-message"]').exists()).toBe(false);
  });

  it("keeps the switch on and shows the save message when the save fails", async () => {
    pushRegistration.mockResolvedValue(registrationWith(subscription));
    saveSubscription.mockRejectedValue(new Error("network"));

    const wrapper = await mountSection();

    expect(switchInput(wrapper).element.checked).toBe(true);
    expect(wrapper.get('[data-testid="push-message"]').text()).toBe(
      texts.push.saveError,
    );
  });

  it("turning the switch on asks enablePush; denied leaves it off with the denied message", async () => {
    pushRegistration.mockResolvedValue(registrationWith(null));
    enablePush.mockResolvedValue({ result: "denied" });
    const wrapper = await mountSection();
    expect(switchInput(wrapper).element.checked).toBe(false);

    await switchInput(wrapper).setValue(true);
    await flushPromises();

    expect(enablePush).toHaveBeenCalledOnce();
    expect(switchInput(wrapper).element.checked).toBe(false);
    expect(wrapper.get('[data-testid="push-message"]').text()).toBe(
      texts.push.denied,
    );
  });

  it("shows the hint instead of the switch where push is not possible", async () => {
    pushRegistration.mockResolvedValue(null);

    const wrapper = await mountSection();

    expect(wrapper.get('[data-testid="push-unsupported"]').text()).toBe(
      texts.unsupported,
    );
    expect(wrapper.find('[data-testid="push-switch"]').exists()).toBe(false);
  });

  it("shows the digest schedule with a loaded profile, without push or with the switch off, and hides it otherwise", async () => {
    pushRegistration.mockResolvedValue(null);
    const unsupported = await mountSection("loaded");
    expect(unsupported.find('[data-testid="push-unsupported"]').exists()).toBe(
      true,
    );
    expect(unsupported.find('[data-testid="digest-schedule"]').exists()).toBe(
      true,
    );

    pushRegistration.mockResolvedValue(registrationWith(null));
    const off = await mountSection("loaded");
    expect(switchInput(off).element.checked).toBe(false);
    expect(off.find('[data-testid="digest-schedule"]').exists()).toBe(true);

    for (const state of ["loading", "error"]) {
      const hidden = await mountSection(state);
      expect(hidden.find('[data-testid="digest-schedule"]').exists()).toBe(
        false,
      );
    }
  });
});
