import { fileURLToPath } from "node:url";
import { mergeConfig, defineConfig, configDefaults } from "vitest/config";
import viteConfig from "./vite.config.js";

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: "jsdom",
      exclude: [...configDefaults.exclude, "e2e/**"],
      root: fileURLToPath(new URL("./", import.meta.url)),
      setupFiles: ["./vitest.setup.js"],
      // Vuetify ships ESM with CSS imports; Vitest must process it, not load it as is.
      server: { deps: { inline: ["vuetify"] } },
      // A test that navigates to a lazy page imports and transforms it, with its Vuetify components,
      // on the first run; on a busy machine that alone can pass the default 5 s.
      testTimeout: 15000,
    },
  }),
);
