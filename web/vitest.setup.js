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
