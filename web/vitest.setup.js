import { vi } from "vitest";
import { ref } from "vue";

// jsdom has no ResizeObserver, which Vuetify's layout uses.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

// jsdom has no visualViewport, which Vuetify's overlays (snackbar, menu) listen to.
vi.stubGlobal(
  "visualViewport",
  Object.assign(new EventTarget(), {
    width: 1024,
    height: 768,
    offsetLeft: 0,
    offsetTop: 0,
    scale: 1,
  }),
);

// No service worker in jsdom: every spec that renders App gets a worker-free registration.
vi.mock("virtual:pwa-register/vue", () => ({
  useRegisterSW: vi.fn(() => ({
    needRefresh: ref(false),
    offlineReady: ref(false),
    updateServiceWorker: vi.fn(),
  })),
}));
