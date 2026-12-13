import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import js from "@eslint/js";
import pluginVue from "eslint-plugin-vue";
import pluginVitest from "@vitest/eslint-plugin";
import pluginOxlint from "eslint-plugin-oxlint";
import skipFormatting from "eslint-config-prettier/flat";

export default defineConfig([
  {
    name: "app/files-to-lint",
    files: ["**/*.{vue,js,mjs,jsx}"],
  },

  globalIgnores([
    "**/dist/**",
    "**/dist-ssr/**",
    "**/coverage/**",
    "**/test-results/**",
    "**/playwright-report/**",
  ]),

  {
    languageOptions: {
      globals: {
        ...globals.browser,
      },
    },
  },

  // The Playwright config and specs run in Node (TEST-1).
  {
    name: "app/e2e",
    files: ["playwright.config.js", "e2e/**"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },

  js.configs.recommended,
  ...pluginVue.configs["flat/essential"],

  {
    ...pluginVitest.configs.recommended,
    files: ["src/**/__tests__/*"],
  },

  ...pluginOxlint.buildFromOxlintConfigFile(".oxlintrc.json"),

  skipFormatting,

  // After oxlint and eslint-config-prettier, so that neither turns these rules off (JS-10).
  {
    name: "app/project-rules",
    rules: {
      eqeqeq: ["error", "always"],
      "prefer-const": "error",
      "no-var": "error",
      curly: ["error", "all"],
      // No static style attributes: shared rules go in src/styles/utilities.css (no-inline-styles).
      "vue/no-static-inline-styles": "error",
    },
  },
]);
