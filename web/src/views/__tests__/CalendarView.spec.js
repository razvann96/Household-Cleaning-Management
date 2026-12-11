import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import CalendarView from "../CalendarView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const originalWidth = window.innerWidth;
const kitchen = { id: "k", name: "Kitchen" };
const DUE = [
  {
    day: "2026-12-11",
    id: "c1",
    title: "Floor",
    room: kitchen,
    assignee: null,
  },
  {
    day: "2026-12-09",
    id: "c2",
    title: "Oven",
    room: kitchen,
    assignee: "u2",
    overdue: true,
  },
];
const completion = (id, title, uid, status) => ({
  id,
  chore: { id: `chore-${id}`, title },
  room: kitchen,
  by: { uid, name: uid },
  status,
  day: "2026-12-10",
});
const DONE = [
  completion("d1", "Dishes", "u1", "done"),
  completion("d2", "Laundry", "u2", "skipped"),
];

// Every request gets the same entries, with the requested range and the given today.
function answerWith(today = "2026-12-11", due = DUE, done = DONE) {
  get.mockImplementation(async (path) => {
    const query = new URLSearchParams(path.split("?")[1]);
    return {
      from: query.get("from"),
      to: query.get("to"),
      timezone: "Europe/Bucharest",
      today,
      due,
      done,
    };
  });
}

const requested = () => get.mock.calls.at(-1)[0].split("?")[1];

// useDisplay() reads window.innerWidth when the plugin is created; jsdom has no layout.
async function mountCalendar({ width = 1280, locale = "ro" } = {}) {
  Object.defineProperty(window, "innerWidth", {
    value: width,
    configurable: true,
  });
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push("/calendar");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  useAuthStore(pinia).user = { uid: "u1", displayName: "Ana" };
  const i18n = createAppI18n(locale);
  const wrapper = mount(CalendarView, {
    attachTo: document.body,
    global: { plugins: [i18n, createAppVuetify(i18n), router, pinia] },
  });
  await flushPromises();
  return wrapper;
}

// Each entry's name, kind and the day of the cell it is drawn in.
const entries = (wrapper) =>
  wrapper.findAll("a[data-kind]").map((link) => ({
    name: link.text(),
    kind: link.attributes("data-kind"),
    day: link.element.closest("[data-date]")?.getAttribute("data-date"),
  }));
const names = (wrapper) => entries(wrapper).map(({ name }) => name);

async function click(wrapper, testId) {
  await wrapper.get(`[data-testid="${testId}"]`).trigger("click");
  await flushPromises();
}

describe("CalendarView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 11, 12)); // Friday, 11 December 2026
  });
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    Object.defineProperty(window, "innerWidth", {
      value: originalWidth,
      configurable: true,
    });
  });
  enableAutoUnmount(afterEach);

  it("on a desktop shows the month, requests its grid and draws the entries on their days (T6)", async () => {
    answerWith();

    const wrapper = await mountCalendar();

    expect(requested()).toBe("from=2026-11-30&to=2027-01-03");
    expect(wrapper.find(".v-calendar-weekly").exists()).toBe(true);
    expect(entries(wrapper)).toEqual(
      expect.arrayContaining([
        { name: "Floor", kind: "due", day: "2026-12-11" },
        { name: "Oven", kind: "overdue", day: "2026-12-09" },
        { name: "Dishes", kind: "done", day: "2026-12-10" },
      ]),
    );
  });

  it("on a phone shows the week without an hourly grid (T7)", async () => {
    answerWith();

    const wrapper = await mountCalendar({ width: 360 });

    expect(requested()).toBe("from=2026-12-07&to=2026-12-13");
    expect(wrapper.find(".v-calendar-daily").exists()).toBe(true);
    expect(names(wrapper)).toContain("Floor");
    expect(wrapper.find(".v-calendar-daily__interval").exists()).toBe(false);
  });

  it("Next requests the next month's grid; at the window's end Next is disabled (T8)", async () => {
    answerWith();
    const wrapper = await mountCalendar();

    await click(wrapper, "calendar-next");

    expect(requested()).toBe("from=2026-12-28&to=2027-01-31");

    // The household's today two years back puts December 2026 past the window's end (D139): the
    // range is clamped to today + 729 once the answer arrives.
    answerWith("2024-12-20");
    const late = await mountCalendar();

    expect(requested()).toBe("from=2026-11-30&to=2026-12-19");
    expect(
      late.get('[data-testid="calendar-next"]').attributes("disabled"),
    ).toBeDefined();
  });

  it("keeps the focused day inside the window, so a view switch at the start never asks for an empty range (R3)", async () => {
    answerWith();
    const wrapper = await mountCalendar();
    for (let step = 0; step < 12; step += 1) {
      await click(wrapper, "calendar-prev");
    }

    await click(wrapper, "calendar-view-week");

    // Monday first; the window starts at today - 364 = 2025-12-12.
    expect(requested()).toBe("from=2025-12-12&to=2025-12-14");
  });

  it("marks each entry's kind and gives the done one its check icon (T9)", async () => {
    answerWith();

    const wrapper = await mountCalendar();

    const kinds = Object.fromEntries(
      entries(wrapper).map(({ name, kind }) => [name, kind]),
    );
    expect(kinds).toEqual({
      Floor: "due",
      Oven: "overdue",
      Dishes: "done",
      Laundry: "skipped",
    });
    const dishes = wrapper
      .findAll("a[data-kind]")
      .find((link) => link.text() === "Dishes");
    expect(dishes.find('[data-testid="calendar-icon-done"]').exists()).toBe(
      true,
    );
  });

  it("an entry links to its room; a day number opens that day's view (T10)", async () => {
    answerWith();
    const wrapper = await mountCalendar();

    const floor = wrapper
      .findAll("a[data-kind]")
      .find((link) => link.text() === "Floor");
    expect(floor.attributes("href")).toBe("/rooms/k");

    await click(wrapper, "calendar-day-2026-12-15");

    expect(requested()).toBe("from=2026-12-15&to=2026-12-15");
    expect(
      wrapper.get('[data-testid="calendar-view-day"]').classes(),
    ).toContain("v-btn--active");
  });

  it("Mine hides another member's entries without a new request (T11)", async () => {
    answerWith();
    const wrapper = await mountCalendar();
    const calls = get.mock.calls.length;

    await wrapper.get('[data-testid="calendar-mine"] input').setValue(true);
    await flushPromises();

    expect(names(wrapper).sort()).toEqual(["Dishes", "Floor"]);
    expect(get.mock.calls.length).toBe(calls);
  });

  it("a failed load shows the error and Retry loads the entries (T12)", async () => {
    get.mockRejectedValueOnce(new ApiError(500, "Internal server error"));
    const wrapper = await mountCalendar();

    expect(wrapper.find('[role="alert"]').exists()).toBe(true);

    answerWith();
    await click(wrapper, "calendar-retry");

    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(names(wrapper)).toContain("Floor");
  });

  it.each([
    ["en", "December 2026", "2026-11-29", /^sun/i],
    ["ro", "decembrie 2026", "2026-11-30", /^lu/i],
  ])(
    "in %s the title is %s and the week starts on the locale's first day (T13)",
    async (locale, title, from, firstWeekday) => {
      answerWith();

      const wrapper = await mountCalendar({ locale });

      expect(wrapper.get('[data-testid="calendar-title"]').text()).toBe(title);
      expect(requested()).toContain(`from=${from}`);
      const weekdays = wrapper.findAll(".v-calendar-weekly__head-weekday");
      expect(weekdays[0].text()).toMatch(firstWeekday);
    },
  );
});
