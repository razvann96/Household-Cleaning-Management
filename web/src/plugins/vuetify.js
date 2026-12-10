import "vuetify/styles";
import { useI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import { aliases, mdi } from "vuetify/iconsets/mdi-svg";
import { en, ro } from "vuetify/locale";
import { createVueI18nAdapter } from "vuetify/locale/adapters/vue-i18n";
import { THEMES } from "@/theme.js";

// A factory, not a singleton: each test builds its own instance (TEST-4). With the app's i18n,
// Vuetify's own texts and date formats come from vue-i18n and follow its language (R9); without it
// (most specs), Vuetify keeps its English defaults.
export function createAppVuetify(i18n) {
  // The adapter shares vue-i18n's locale ref, so a language switch reaches the pickers.
  const locale = i18n && { adapter: createVueI18nAdapter({ i18n, useI18n }) };
  i18n?.global.mergeLocaleMessage("ro", { $vuetify: ro });
  i18n?.global.mergeLocaleMessage("en", { $vuetify: en });
  return createVuetify({
    // Vuetify 4 would switch at 1145px; the shell switches at 960px (R2, R3).
    display: { mobileBreakpoint: 960 },
    // Built-in icons (select arrows, checkboxes) as inline SVG paths; content icons come from icons.js.
    icons: { defaultSet: "mdi", aliases, sets: { mdi } },
    // The device's colour scheme chooses light or dark (R2); a manual choice comes with theme-switcher.
    theme: { defaultTheme: "system", themes: THEMES },
    ...(locale && { locale }),
  });
}
