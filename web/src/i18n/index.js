import { createI18n } from "vue-i18n";

export const DEFAULT_LOCALE = "ro";
export const SUPPORTED_LOCALES = ["ro", "en"];

// Each feature's locales/<feature>/<locale>.json; one top-level key per file, so a shallow merge is enough.
const localeFiles = import.meta.glob("./locales/*/*.json", {
  eager: true,
  import: "default",
});

function buildMessages(files) {
  const messages = Object.fromEntries(
    SUPPORTED_LOCALES.map((locale) => [locale, {}]),
  );
  for (const [path, content] of Object.entries(files)) {
    const locale = path.match(/\/(\w+)\.json$/)?.[1];
    if (messages[locale]) {
      Object.assign(messages[locale], content);
    }
  }
  return messages;
}

// A factory, not a singleton: each test mounts its own instance (TEST-4).
export function createAppI18n(locale = DEFAULT_LOCALE) {
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages: buildMessages(localeFiles),
  });
}
