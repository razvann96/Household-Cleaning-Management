import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, patch } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import { useHouseholdStore } from "@/stores/household.js";
import { PALETTES } from "@/theme.js";
import AppearanceSettings from "../AppearanceSettings.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  patch: vi.fn(),
}));

// The section as SettingsView shows it: the profile loaded, without a saved theme. The test device
// is light, so "system" shows the light colours.
function mountSection() {
  const pinia = createPinia();
  const household = useHouseholdStore(pinia);
  household.profile = { locale: "en" };
  household.state = "loaded";
  const vuetify = createAppVuetify();
  const wrapper = mount(AppearanceSettings, {
    global: { plugins: [createAppI18n("en"), vuetify, pinia] },
  });
  return { wrapper, theme: vuetify.theme };
}

const primary = (theme) => theme.current.value.colors.primary;
const pressed = (wrapper, id) =>
  wrapper.get(`[data-testid="${id}"]`).attributes("aria-pressed");
// Vuetify's own pressed style, which must follow the choice as aria-pressed does.
const active = (wrapper, id) =>
  wrapper.get(`[data-testid="${id}"]`).classes("v-btn--active");

describe("AppearanceSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("applies a picked palette at once and saves it with the mode", async () => {
    let answer;
    patch.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    const { wrapper, theme } = mountSection();

    await wrapper.get('[data-testid="palette-lavender"]').trigger("click");

    // Before the PATCH answers.
    expect(primary(theme)).toBe(PALETTES.lavender.light.colors.primary);
    expect(patch).toHaveBeenCalledWith("/me", {
      theme: { palette: "lavender", mode: "system" },
    });
    answer({
      locale: "en",
      theme: { palette: "lavender", mode: "system" },
    });
    await flushPromises();
    expect(pressed(wrapper, "palette-lavender")).toBe("true");
    expect(active(wrapper, "palette-lavender")).toBe(true);
    expect(wrapper.find('[data-testid="appearance-error"]').exists()).toBe(
      false,
    );
  });

  it("brings back the previous choice and shows an error when the save fails", async () => {
    patch.mockRejectedValue(new ApiError(500, "boom"));
    const { wrapper, theme } = mountSection();

    await wrapper.get('[data-testid="palette-sage"]').trigger("click");
    await flushPromises();

    expect(primary(theme)).toBe(PALETTES.teal.light.colors.primary);
    expect(pressed(wrapper, "palette-teal")).toBe("true");
    expect(pressed(wrapper, "palette-sage")).toBe("false");
    expect(active(wrapper, "palette-teal")).toBe(true);
    expect(active(wrapper, "palette-sage")).toBe(false);
    expect(wrapper.get('[data-testid="appearance-error"]').text()).toContain(
      "Your preferences could not be saved.",
    );
  });
});
