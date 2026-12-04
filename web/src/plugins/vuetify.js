import "vuetify/styles";
import { createVuetify } from "vuetify";

// A factory, not a singleton: each test builds its own instance (TEST-4).
export function createAppVuetify() {
  return createVuetify({
    // Vuetify 4 would switch at 1145px; the shell switches at 960px (R2, R3).
    display: { mobileBreakpoint: 960 },
    theme: {
      defaultTheme: "light",
      themes: {
        light: {
          colors: {
            primary: "#2F6F6A",
            background: "#F7F5F0",
            surface: "#FFFFFF",
          },
        },
      },
    },
  });
}
