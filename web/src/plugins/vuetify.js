import "vuetify/styles";
import { createVuetify } from "vuetify";
import { aliases, mdi } from "vuetify/iconsets/mdi-svg";
import { THEMES } from "@/theme.js";

// A factory, not a singleton: each test builds its own instance (TEST-4).
export function createAppVuetify() {
  return createVuetify({
    // Vuetify 4 would switch at 1145px; the shell switches at 960px (R2, R3).
    display: { mobileBreakpoint: 960 },
    // Built-in icons (select arrows, checkboxes) as inline SVG paths; content icons come from icons.js.
    icons: { defaultSet: "mdi", aliases, sets: { mdi } },
    // The device's colour scheme chooses light or dark (R2); a manual choice comes with theme-switcher.
    theme: { defaultTheme: "system", themes: THEMES },
  });
}
