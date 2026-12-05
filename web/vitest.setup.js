import { vi } from "vitest";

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
