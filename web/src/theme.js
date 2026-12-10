// The app's colours, one source for Vuetify (plugins/vuetify.js) and the PWA manifest (vite.config.js).
// Plain data, no imports, so vite.config.js can load it in Node.
// Checked for WCAG AA (vuetify.spec.js): body text 4.5:1, UI parts 3:1. Vuetify computes the on-* colours.
// Colour supports a meaning, never carries it alone (D172).
export const THEMES = {
  light: {
    dark: false,
    colors: {
      primary: "#2A6762", // teal
      secondary: "#9C4524", // terracotta
      background: "#F8FAF9",
      surface: "#FFFFFF",
      "surface-light": "#E6F1EE", // row cards, navigation
      error: "#B3261E",
      warning: "#8A5300",
      success: "#256B29",
      info: "#1D5FA8",
    },
  },
  dark: {
    dark: true,
    colors: {
      primary: "#7CCFC4",
      secondary: "#F2A77E",
      background: "#0E1514",
      surface: "#162120",
      "surface-light": "#1E2D2B",
      error: "#F2B8B5",
      warning: "#F3C567",
      success: "#8BD39A",
      info: "#9CC8F5",
    },
  },
};
