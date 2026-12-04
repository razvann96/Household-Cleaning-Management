import { createI18n } from "vue-i18n";
import en from "./en.json";
import ro from "./ro.json";

export const DEFAULT_LOCALE = "ro";

// A factory, not a singleton: each test mounts its own instance (TEST-4).
export function createAppI18n(locale = DEFAULT_LOCALE) {
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages: { ro, en },
  });
}
