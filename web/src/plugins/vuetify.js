import "vuetify/styles";
import { useI18n } from "vue-i18n";
import { createVuetify } from "vuetify";
import { aliases, mdi } from "vuetify/iconsets/mdi-svg";
import { en, ro } from "vuetify/locale";
import { createVueI18nAdapter } from "vuetify/locale/adapters/vue-i18n";
import { DEFAULT_THEME, PALETTES, THEMES, THEME_MODES } from "@/theme.js";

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
    // Teal, with the device's colour scheme choosing light or dark (R2), until applyTheme sets the
    // member's choice.
    theme: { defaultTheme: "system", themes: THEMES },
    ...(locale && { locale }),
  });
}

// The member's choice (ui-themes): the palette's colours go into Vuetify's light and dark themes, so
// "system" keeps resolving through Vuetify's own prefers-color-scheme listener. Only the colour keys are
// overwritten: the parsed themes also hold Vuetify's variables. Unknown or missing parts give the default.
// `theme` is useTheme() in a component, or vuetify.theme.
export function applyTheme(theme, choice) {
  // hasOwn, so a key such as "toString" never resolves (as iconOf).
  const name = Object.hasOwn(PALETTES, choice?.palette)
    ? choice.palette
    : DEFAULT_THEME.palette;
  const mode = THEME_MODES.includes(choice?.mode)
    ? choice.mode
    : DEFAULT_THEME.mode;
  Object.assign(theme.themes.value.light.colors, PALETTES[name].light.colors);
  Object.assign(theme.themes.value.dark.colors, PALETTES[name].dark.colors);
  theme.change(mode);
}
