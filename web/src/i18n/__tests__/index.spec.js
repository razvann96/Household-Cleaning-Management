import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n, DEFAULT_LOCALE, setLocale } from "@/i18n";

const STORAGE_KEY = "household-cleaning.locale";

function blockStorage() {
  const blocked = () => {
    throw new DOMException("The operation is insecure.", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
}

describe("createAppI18n and setLocale", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.lang = "";
  });

  it("keeps the chosen language after a reload and sets it on <html lang>", () => {
    setLocale(createAppI18n().global.locale, "en");
    document.documentElement.lang = ""; // a reload starts with a fresh document

    const reloaded = createAppI18n();

    expect(reloaded.global.locale.value).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  it("starts in Romanian when no language is saved or the saved one is not supported", () => {
    expect(createAppI18n().global.locale.value).toBe(DEFAULT_LOCALE);

    localStorage.setItem(STORAGE_KEY, "fr");

    expect(createAppI18n().global.locale.value).toBe(DEFAULT_LOCALE);
    expect(DEFAULT_LOCALE).toBe("ro");
  });

  it("works in Romanian and still switches the language when the browser blocks storage", () => {
    blockStorage();

    const i18n = createAppI18n();
    expect(i18n.global.locale.value).toBe("ro");

    expect(() => setLocale(i18n.global.locale, "en")).not.toThrow();
    expect(i18n.global.locale.value).toBe("en");
    expect(Storage.prototype.getItem).toHaveBeenCalled();
    expect(Storage.prototype.setItem).toHaveBeenCalled();
  });
});
