import { createI18n } from "vue-i18n";

export const DEFAULT_LOCALE = "ro";
export const SUPPORTED_LOCALES = ["ro", "en"];
const STORAGE_KEY = "household-cleaning.locale";

const ROMANIAN_PLURAL = new Intl.PluralRules("ro");
// Form names by number of forms; any other count keeps vue-i18n's default rule.
const ROMANIAN_FORMS = {
  4: ["zero", "one", "few", "other"],
  3: ["one", "few", "other"],
};

// Romanian plural messages: "zero | one | few | other" or "one | few | other".
// "other" (20–100, 120–200…) takes "de": "20 de aparate"; CLDR, as the API digest.
function romanianPluralRule(choice, choicesLength, defaultRule) {
  const forms = ROMANIAN_FORMS[choicesLength];
  if (!forms) {
    return defaultRule(choice, choicesLength);
  }
  const count = Math.abs(choice);
  const form =
    choicesLength === 4 && count === 0 ? "zero" : ROMANIAN_PLURAL.select(count);
  return forms.indexOf(form);
}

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

function readSavedLocale() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return SUPPORTED_LOCALES.includes(saved) ? saved : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE; // storage blocked (private mode, privacy settings)
  }
}

// The only place that changes the language: the vue-i18n locale, <html lang> and the saved choice (R2, R5).
export function setLocale(localeRef, locale) {
  localeRef.value = locale;
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // storage blocked: the choice lasts for this visit only (R4)
  }
}

// A factory, not a singleton: each test mounts its own instance (TEST-4).
// Without an argument it starts in the saved language, or in Romanian.
export function createAppI18n(locale = readSavedLocale()) {
  document.documentElement.lang = locale;
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    pluralRules: { ro: romanianPluralRule },
    messages: buildMessages(localeFiles),
  });
}
