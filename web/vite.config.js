import { fileURLToPath, URL } from "node:url";

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { VitePWA } from "vite-plugin-pwa";
import vueDevTools from "vite-plugin-vue-devtools";
import vuetify from "vite-plugin-vuetify";
import { THEMES } from "./src/theme.js";

// Same origin in development and preview, so the API needs no CORS (SEC-8).
const apiProxy = { "/api": "http://localhost:3000" };

// https://vite.dev/config/
export default defineConfig({
  // vuetify() after vue(): it imports the Vuetify components that the templates use.
  plugins: [
    vue(),
    vuetify(),
    // No devOptions: the service worker runs only in the build and in `vite preview`.
    VitePWA({
      registerType: "prompt", // the member chooses when to reload, through UpdateSnackbar
      // Icons, favicon.ico and apple-touch-icon come from this SVG; head links and theme-color are injected.
      pwaAssets: {
        image: "public/logo.svg",
        preset: "minimal-2023",
        overrideManifestIcons: true,
      },
      manifest: {
        name: "Household Cleaning",
        short_name: "Cleaning",
        description: "Planificator calm pentru curățenia casei.",
        lang: "ro",
        start_url: "/",
        display: "standalone",
        // One source with the app theme, so the two cannot drift (R9).
        theme_color: THEMES.light.colors.primary,
        background_color: THEMES.light.colors.background,
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg}"], // the app shell only
        // API calls are never cached (no runtimeCaching) and never answered with index.html;
        // neither are Firebase Hosting's reserved /__/ paths (sign-in handler, init.json).
        navigateFallbackDenylist: [/^\/api\//, /^\/__\//],
        // public/push-sw.js is copied as is, not bundled: the push and notificationclick handlers (R9, R10).
        importScripts: ["push-sw.js"],
      },
    }),
    vueDevTools(),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  define: {
    // vue-i18n esm-bundler flags: Composition API only, no devtools in production.
    __VUE_I18N_FULL_INSTALL__: true,
    __VUE_I18N_LEGACY_API__: false,
    __INTLIFY_PROD_DEVTOOLS__: false,
  },
  server: {
    proxy: apiProxy,
    // The lazy views import Vuetify components through vuetify(); transforming them at start lets
    // Vite find those dependencies before the first page, instead of reloading the open page.
    warmup: { clientFiles: ["./src/views/*.vue"] },
  },
  // The built app, with its service worker, talks to the local API.
  preview: { proxy: apiProxy },
});
