import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VDatePicker } from "vuetify/components";
import { createAppI18n } from "@/i18n";
import { applyTheme, createAppVuetify } from "@/plugins/vuetify";
import { PALETTES } from "@/theme.js";

// WCAG 2 contrast. Accepts "#RGB" and "#RRGGBB": Vuetify's computed on-* colours are "#FFF" and "#000".
function rgbOf(hex) {
  const h = hex.slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}
function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// A colour at the given opacity over a background: Vuetify's tonal chips, buttons and active nav items.
const over = (fg, bg, alpha) =>
  fg.map((v, i) => alpha * v + (1 - alpha) * bg[i]);

const ROLES = ["primary", "secondary", "error", "warning", "success", "info"];
const SURFACES = ["background", "surface", "surface-light"];

const CHOICES = Object.keys(PALETTES).flatMap((palette) =>
  ["light", "dark"].map((mode) => ({ palette, mode })),
);

describe("Vuetify theme", () => {
  describe.each(CHOICES)("$palette $mode", (choice) => {
    const { theme } = createAppVuetify();
    applyTheme(theme, choice);
    const { colors } = theme.computedThemes.value[choice.mode];

    it("gives every colour an on-colour with AA contrast", () => {
      const low = [...ROLES, ...SURFACES].filter(
        (role) =>
          contrast(rgbOf(colors[role]), rgbOf(colors[`on-${role}`])) < 4.5,
      );

      expect(low).toEqual([]);
    });

    it("keeps each role colour readable as text on its tonal tint over a row card", () => {
      const card = rgbOf(colors["surface-light"]);
      const low = ROLES.filter((role) => {
        const fg = rgbOf(colors[role]);
        return contrast(fg, over(fg, card, 0.12)) < 4.5;
      });

      expect(low).toEqual([]);
    });

    // .fresh-tint raises the card subtitle to full opacity, so all card text is on-surface at high emphasis.
    it("keeps the card text readable on each freshness tint", () => {
      const { variables } = theme.computedThemes.value[choice.mode];
      const surface = rgbOf(colors.surface);
      const low = ["success", "warning", "error"].filter((role) => {
        const tint = over(rgbOf(colors[role]), surface, 0.12);
        const text = over(
          rgbOf(colors["on-surface"]),
          tint,
          Number(variables["high-emphasis-opacity"]),
        );
        return contrast(text, tint) < 4.5;
      });

      expect(low).toEqual([]);
    });
  });

  it("applies a chosen palette and mode, and the default for unknown names", () => {
    const { theme } = createAppVuetify();

    applyTheme(theme, { palette: "sage", mode: "dark" });
    expect(theme.name.value).toBe("dark");
    expect(theme.current.value.colors.primary).toBe(
      PALETTES.sage.dark.colors.primary,
    );

    applyTheme(theme, { palette: "toString", mode: "x" });
    expect(theme.global.name.value).toBe("light"); // the test device is light
    expect(theme.current.value.colors.primary).toBe(
      PALETTES.teal.light.colors.primary,
    );
    expect(theme.isSystem.value).toBe(true);
  });

  describe("on a device in dark mode", () => {
    // Only matchMedia is restored: vi.unstubAllGlobals() would also drop the setup file's stubs.
    afterEach(() => {
      delete globalThis.matchMedia;
      vi.resetModules();
    });

    it("starts with the dark theme", async () => {
      // Vuetify reads matchMedia when its module loads, so the plugin is imported afresh.
      globalThis.matchMedia = () => ({
        matches: true,
        addEventListener() {},
        removeEventListener() {},
      });
      vi.resetModules();
      const { createAppVuetify: fresh } = await import("@/plugins/vuetify.js");

      expect(fresh().theme.global.name.value).toBe("dark");
    });
  });
});

describe("Vuetify locale", () => {
  // The weekday initials, in the order the month grid shows them.
  const weekdays = (wrapper) =>
    wrapper
      .findAll(".v-date-picker-month__weekday")
      .map((day) => day.text())
      .join("");

  it("gives the date picker its texts and first weekday in the app language, also after a switch", async () => {
    const i18n = createAppI18n("ro");
    const wrapper = mount(VDatePicker, {
      props: { modelValue: new Date(2026, 11, 10) },
      global: { plugins: [i18n, createAppVuetify(i18n)] },
    });

    expect(wrapper.text()).toContain("Selectați data");
    expect(weekdays(wrapper).toLowerCase()).toBe("lmmjvsd");

    i18n.global.locale.value = "en";
    await nextTick();

    expect(wrapper.text()).toContain("Select date");
    expect(weekdays(wrapper).toLowerCase()).toBe("smtwtfs");
    wrapper.unmount();
  });
});
