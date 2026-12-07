import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, patch } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enPages from "@/i18n/locales/pages/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import LanguageSwitcher from "../LanguageSwitcher.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  patch: vi.fn(),
}));

// Signed in means a user in the auth store and the profile loaded, as the guard leaves them.
function mountSwitcher({ signedIn }) {
  const pinia = createPinia();
  if (signedIn) {
    useAuthStore(pinia).user = { uid: "u1" };
    const household = useHouseholdStore(pinia);
    household.profile = { locale: "ro" };
    household.state = "loaded";
  }
  return mount(LanguageSwitcher, {
    attachTo: document.body,
    global: { plugins: [createAppI18n("ro"), createAppVuetify(), pinia] },
  });
}

const button = (wrapper, code) => wrapper.get(`button[lang="${code}"]`);

describe("LanguageSwitcher", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("saves the chosen language to the profile when signed in", async () => {
    patch.mockResolvedValue({ locale: "en" });
    const wrapper = mountSwitcher({ signedIn: true });

    await button(wrapper, "en").trigger("click");
    await flushPromises();

    expect(patch).toHaveBeenCalledWith("/me", { locale: "en" });
    expect(document.documentElement.lang).toBe("en");
  });

  it("keeps the new language and shows a message when the save fails", async () => {
    patch.mockRejectedValue(new ApiError(500, "boom"));
    const wrapper = mountSwitcher({ signedIn: true });

    await button(wrapper, "en").trigger("click");
    await flushPromises();

    expect(button(wrapper, "en").attributes("aria-pressed")).toBe("true");
    // The snackbar is teleported out of the wrapper, into the document body.
    await vi.waitFor(() =>
      expect(document.body.textContent).toContain(
        enPages.pages.settings.preferences.languageError,
      ),
    );
  });

  it("sends nothing when signed out", async () => {
    const wrapper = mountSwitcher({ signedIn: false });

    await button(wrapper, "en").trigger("click");
    await flushPromises();

    expect(patch).not.toHaveBeenCalled();
    expect(document.documentElement.lang).toBe("en");
  });
});
