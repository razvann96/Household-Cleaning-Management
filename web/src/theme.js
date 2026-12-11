// The app's colours, one source for Vuetify (plugins/vuetify.js) and the PWA manifest (vite.config.js).
// Plain data, no imports, so vite.config.js can load it in Node.
// Checked for WCAG AA (vuetify.spec.js), every palette in light and dark: body text 4.5:1, UI parts 3:1.
// Vuetify computes the on-* colours. Colour supports a meaning, never carries it alone (D172).

// The status colours are the same in every palette, per mode.
const STATUS = {
  light: {
    error: "#B3261E",
    warning: "#8A5300",
    success: "#256B29",
    info: "#1D5FA8",
  },
  dark: {
    error: "#F2B8B5",
    warning: "#F3C567",
    success: "#8BD39A",
    info: "#9CC8F5",
  },
};

// A palette's two Vuetify themes; each mode gives primary, secondary, background, surface and
// surface-light (row cards, navigation).
const palette = (light, dark) => ({
  light: { dark: false, colors: { ...light, ...STATUS.light } },
  dark: { dark: true, colors: { ...dark, ...STATUS.dark } },
});

// The member's choice (ui-themes); the API accepts the same names (api/src/validation/users.js).
export const PALETTES = {
  teal: palette(
    {
      primary: "#2A6762", // teal
      secondary: "#9C4524", // terracotta
      background: "#F8FAF9",
      surface: "#FFFFFF",
      "surface-light": "#E6F1EE",
    },
    {
      primary: "#7CCFC4",
      secondary: "#F2A77E",
      background: "#0E1514",
      surface: "#162120",
      "surface-light": "#1E2D2B",
    },
  ),
  sage: palette(
    {
      primary: "#4A6741", // sage green
      secondary: "#7D4E2D", // clay
      background: "#F7F9F5",
      surface: "#FFFFFF",
      "surface-light": "#E9EFE4",
    },
    {
      primary: "#A9CB9B",
      secondary: "#E9B98C",
      background: "#11150F",
      surface: "#192017",
      "surface-light": "#232B20",
    },
  ),
  lavender: palette(
    {
      primary: "#5A4A8A", // lavender
      secondary: "#8A3D62", // plum
      background: "#F9F8FC",
      surface: "#FFFFFF",
      "surface-light": "#EFECF7",
    },
    {
      primary: "#C9BBF2",
      secondary: "#F3A9C6",
      background: "#131218",
      surface: "#1C1A24",
      "surface-light": "#272431",
    },
  ),
};

export const THEME_MODES = ["light", "dark", "system"];

// Before the profile loads, on the sign-in page and for a profile without a theme (R4).
export const DEFAULT_THEME = { palette: "teal", mode: "system" };

// The default palette; vite.config.js reads THEMES.light for the PWA manifest (R6).
export const THEMES = PALETTES.teal;
