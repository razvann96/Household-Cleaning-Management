import { DOMWrapper, flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { useRegisterSW } from "virtual:pwa-register/vue";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/install/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import UpdateSnackbar from "../UpdateSnackbar.vue";

// The snackbar is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

describe("UpdateSnackbar", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("offers a reload when a new version waits", async () => {
    const updateServiceWorker = vi.fn();
    vi.mocked(useRegisterSW).mockReturnValueOnce({
      needRefresh: ref(true),
      offlineReady: ref(false),
      updateServiceWorker,
    });
    mount(UpdateSnackbar, {
      attachTo: document.body,
      global: { plugins: [createAppI18n("en"), createAppVuetify()] },
    });
    await flushPromises();

    expect(inBody('[data-testid="update-snackbar"]').text()).toContain(
      en.install.update.message,
    );
    await inBody('[data-testid="update-reload"]').trigger("click");

    expect(updateServiceWorker).toHaveBeenCalledTimes(1);
    expect(updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it("closes without a reload on Later", async () => {
    const updateServiceWorker = vi.fn();
    const needRefresh = ref(true);
    vi.mocked(useRegisterSW).mockReturnValueOnce({
      needRefresh,
      offlineReady: ref(false),
      updateServiceWorker,
    });
    mount(UpdateSnackbar, {
      attachTo: document.body,
      global: { plugins: [createAppI18n("en"), createAppVuetify()] },
    });
    await flushPromises();

    const later = inBody('[data-testid="update-later"]');
    expect(later.text()).toBe(en.install.update.later);
    await later.trigger("click");

    expect(needRefresh.value).toBe(false);
    expect(updateServiceWorker).not.toHaveBeenCalled();
  });
});
