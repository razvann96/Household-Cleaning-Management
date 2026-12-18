import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VDateInput } from "vuetify/components";
import { ApiError, get, patch } from "@/api/http.js";
import { toDate } from "@/awayPeriod.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/away/en.json";
import ro from "@/i18n/locales/away/ro.json";
import { formatDay } from "@/planActions.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { useHouseholdStore } from "@/stores/household.js";
import AwayPeriodSettings from "../AwayPeriodSettings.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
}));

const text = en.away.settings;
const TODAY = "2026-12-10"; // the faked clock's day, in UTC and in the household's zone
const PERIOD = { from: "2026-12-20", to: "2026-12-27" };

// The section as SettingsView shows it: the profile loaded, one household with its zone.
async function mountSection({ away, locale = "en" } = {}) {
  const pinia = createPinia();
  const household = useHouseholdStore(pinia);
  household.householdIds = ["h1"];
  household.profile = { locale: "ro", ...(away && { away }) };
  household.state = "loaded";
  const wrapper = mount(AwayPeriodSettings, {
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), pinia],
    },
  });
  await flushPromises();
  return wrapper;
}

const shown = (wrapper) => wrapper.get('[data-testid="away-current"]').text();
const find = (wrapper, id) => wrapper.find(`[data-testid="${id}"]`);

// One day for one click, two for a range.
async function pick(wrapper, ...days) {
  wrapper
    .findComponent(VDateInput)
    .vm.$emit("update:modelValue", days.map(toDate));
  await flushPromises();
}

async function save(wrapper) {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("AwayPeriodSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Only Date: real timers keep flushPromises and Vuetify's transitions working.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${TODAY}T12:00:00Z`));
    get.mockResolvedValue({ id: "h1", timezone: "Europe/Bucharest" });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the saved period with both days formatted in English and in Romanian", async () => {
    const english = await mountSection({ away: PERIOD });

    expect(get).toHaveBeenCalledWith("/households/h1");
    expect(shown(english)).toBe(
      `${formatDay(PERIOD.from, "en")} – ${formatDay(PERIOD.to, "en")} · ${text.status.upcoming}`,
    );

    const romanian = await mountSection({ away: PERIOD, locale: "ro" });
    expect(shown(romanian)).toContain(
      `${formatDay(PERIOD.from, "ro")} – ${formatDay(PERIOD.to, "ro")}`,
    );
    expect(shown(romanian)).toContain(ro.away.settings.status.upcoming);
  });

  it("saves a picked range as day keys in one PATCH, then shows the new period and Saved", async () => {
    patch.mockResolvedValue({ locale: "ro", away: PERIOD });
    const wrapper = await mountSection();
    expect(shown(wrapper)).toBe(text.none);

    await pick(wrapper, PERIOD.from, PERIOD.to);
    await save(wrapper);

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/me", { away: PERIOD });
    expect(shown(wrapper)).toContain(formatDay(PERIOD.to, "en"));
    expect(find(wrapper, "away-saved").text()).toBe(text.saved);
  });

  it("saves one picked day as a one-day period", async () => {
    const day = { from: PERIOD.from, to: PERIOD.from };
    patch.mockResolvedValue({ locale: "ro", away: day });
    const wrapper = await mountSection();

    await pick(wrapper, day.from);
    await save(wrapper);

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/me", { away: day });
    expect(find(wrapper, "away-saved").text()).toBe(text.saved);
  });

  it("explains one click and two clicks under the field in English and in Romanian", async () => {
    const english = await mountSection();
    expect(english.get('[data-testid="away-range"]').text()).toContain(
      text.rangeHint,
    );

    const romanian = await mountSection({ locale: "ro" });
    expect(romanian.get('[data-testid="away-range"]').text()).toContain(
      ro.away.settings.rangeHint,
    );
  });

  it("refuses an empty field without a request", async () => {
    const wrapper = await mountSection();

    await save(wrapper);

    expect(patch).not.toHaveBeenCalled();
    expect(wrapper.get('[data-testid="away-range"]').text()).toContain(
      text.errors.incomplete,
    );
  });

  it("refuses a 91-day range without a request, and shows a 400 on away under the field with the range kept", async () => {
    const wrapper = await mountSection();
    const field = () => wrapper.get('[data-testid="away-range"]').text();

    await pick(wrapper, "2026-12-20", "2027-03-20");
    await save(wrapper);

    expect(patch).not.toHaveBeenCalled();
    expect(field()).toContain(text.errors.tooLong);

    patch.mockRejectedValue(
      new ApiError(400, "Invalid", { away: "to must not be before yesterday" }),
    );
    await pick(wrapper, PERIOD.from, PERIOD.to);
    await save(wrapper);

    expect(field()).toContain(text.errors.invalid);
    expect(field()).not.toContain("yesterday");
    expect(wrapper.findComponent(VDateInput).props("modelValue")).toEqual([
      toDate(PERIOD.from),
      toDate(PERIOD.to),
    ]);
  });

  it("hides Saved and an earlier failure when a new Save stops at a field error", async () => {
    patch.mockResolvedValue({ locale: "ro", away: PERIOD });
    const wrapper = await mountSection();
    const field = () => wrapper.get('[data-testid="away-range"]').text();

    await pick(wrapper, PERIOD.from, PERIOD.to);
    await save(wrapper);
    expect(find(wrapper, "away-saved").exists()).toBe(true);

    await pick(wrapper, "2026-12-20", "2027-03-20");
    await save(wrapper);
    expect(field()).toContain(text.errors.tooLong);
    expect(find(wrapper, "away-saved").exists()).toBe(false);
    expect(patch).toHaveBeenCalledTimes(1);

    patch.mockRejectedValue(new ApiError(500, "Server down"));
    await pick(wrapper, PERIOD.from, PERIOD.to);
    await save(wrapper);
    expect(find(wrapper, "away-failure").exists()).toBe(true);

    await pick(wrapper, "2026-12-20", "2027-03-20");
    await save(wrapper);
    expect(field()).toContain(text.errors.tooLong);
    expect(find(wrapper, "away-failure").exists()).toBe(false);
    expect(patch).toHaveBeenCalledTimes(2);
  });

  it("clears the period with one PATCH away: null and then shows no period", async () => {
    patch.mockResolvedValue({ locale: "ro" });
    const wrapper = await mountSection({ away: PERIOD });

    await find(wrapper, "away-clear").trigger("click");
    await flushPromises();

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/me", { away: null });
    expect(shown(wrapper)).toBe(text.none);
    expect(find(wrapper, "away-clear").exists()).toBe(false);
  });

  it("warns under Clear while the return is spread, and not for a future period", async () => {
    const back = await mountSection({
      away: { from: "2026-12-01", to: "2026-12-09" },
    });

    expect(find(back, "away-hint").text()).toBe(text.spreadHint);

    const future = await mountSection({ away: PERIOD });
    expect(find(future, "away-hint").exists()).toBe(false);
  });

  it("shows the reason of a failed save and keeps the period; a second Save while one runs sends nothing", async () => {
    let answer;
    patch.mockReturnValue(
      new Promise((resolve, reject) => {
        answer = reject;
      }),
    );
    const wrapper = await mountSection({ away: PERIOD });

    await pick(wrapper, "2026-12-21", "2026-12-28");
    await save(wrapper);
    await save(wrapper);
    expect(patch).toHaveBeenCalledTimes(1);

    answer(new ApiError(500, "boom"));
    await flushPromises();

    expect(find(wrapper, "away-failure").text()).toBe(
      `${text.saveError} ${enErrors.errors.server}`,
    );
    expect(shown(wrapper)).toContain(formatDay(PERIOD.to, "en"));
    expect(find(wrapper, "away-saved").exists()).toBe(false);
  });
});
