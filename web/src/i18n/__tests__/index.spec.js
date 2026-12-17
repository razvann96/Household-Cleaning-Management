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

describe("Romanian plurals", () => {
  it.each([
    [1, "1 aparat"],
    [2, "2 aparate"],
    [19, "19 aparate"],
    [20, "20 de aparate"],
    [100, "100 de aparate"],
    [101, "101 aparate"],
    [119, "119 aparate"],
    [120, "120 de aparate"],
  ])("writes %i appliances in Romanian as %s", (count, text) => {
    const { t } = createAppI18n("ro").global;

    expect(t("rooms.card.appliances", count)).toBe(text);
  });

  it("shows the zero form of a 4-form message and reads a 3-form message as one | few | other", () => {
    const { t } = createAppI18n("ro").global;

    expect(t("rooms.card.appliances", 0)).toBe("niciun aparat");
    expect(t("rooms.card.overdue", 1)).toBe("1 întârziată");
    expect(t("rooms.card.overdue", 2)).toBe("2 întârziate");
    expect(t("rooms.card.overdue", 20)).toBe("20 de întârziate");
    expect(t("rooms.freshness.attention", 1)).toBe("1 cameră necesită atenție");
    expect(t("rooms.freshness.attention", 20)).toBe(
      "20 de camere necesită atenție",
    );
  });

  it("keeps the English plural texts", () => {
    const { t } = createAppI18n("en").global;

    expect([0, 1, 2, 20].map((n) => t("rooms.card.appliances", n))).toEqual([
      "no appliances",
      "1 appliance",
      "2 appliances",
      "20 appliances",
    ]);
    expect([0, 1, 2, 20].map((n) => t("rooms.delete.confirm", n))).toEqual([
      "Delete room",
      "Delete room and 1 chore",
      "Delete room and 2 chores",
      "Delete room and 20 chores",
    ]);
  });
});
