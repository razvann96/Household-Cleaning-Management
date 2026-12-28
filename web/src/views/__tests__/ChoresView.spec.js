import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { VSelect } from "vuetify/components";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import enPages from "@/i18n/locales/pages/en.json";
import enToday from "@/i18n/locales/today/en.json";
import { watchHousehold } from "@/householdListener.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import ChoresView from "../ChoresView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));
// No real Firestore (TEST-5): the tests call the listener callbacks themselves.
vi.mock("@/householdListener.js");
const stop = vi.fn();

const en = enPages.pages.chores;
const KITCHEN = { id: "k", name: "Kitchen" };
const BATH = { id: "b", name: "Bathroom" };
const chore = (id, fields) => ({
  id,
  title: `Chore ${id}`,
  recurrence: { type: "elastic", everyDays: 7 },
  effort: 1,
  lastDoneAt: null,
  due: "upcoming",
  assignee: null,
  ...fields,
});
// The API's order: by due date.
const CHORES = [
  chore("a", {
    room: KITCHEN,
    nextDueAt: "2026-12-01T10:00:00.000Z",
    due: "overdue",
    assignee: "u1",
    importance: 1,
    minutes: 10,
  }),
  chore("b", {
    room: BATH,
    nextDueAt: "2026-12-01T10:00:00.000Z",
    importance: 3,
    minutes: 30,
  }),
  chore("c", {
    room: BATH,
    nextDueAt: "2026-12-05T10:00:00.000Z",
    importance: 2,
    minutes: 5,
  }),
];

function mockApi(chores = CHORES) {
  get.mockImplementation(async (path) =>
    path === "/households/h1/chores"
      ? chores
      : {
          timezone: "Europe/Bucharest",
          members: { u2: { name: "Bob" }, u1: { name: "Ana" } },
        },
  );
}

// The menu is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function mountView(path = "/chores", locale = "en") {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push(path);
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  useAuthStore(pinia).user = { uid: "u1" };
  const wrapper = mount(ChoresView, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, router };
}

const rowIds = (wrapper) =>
  wrapper
    .findAll("li .text-body-1")
    .map((title) => title.text().replace("Chore ", ""));
const select = (wrapper, testId) =>
  wrapper
    .findAllComponents(VSelect)
    .find((item) => item.attributes("data-testid") === testId);
const titles = (wrapper, testId) =>
  select(wrapper, testId)
    .props("items")
    .map((item) => item.title);
// A navigation can wait for a lazy route component, longer than flushPromises.
async function settle(replace) {
  await replace.mock.results.at(-1)?.value;
  await flushPromises();
}
const chipText = (wrapper) =>
  wrapper.find('[data-testid="live-chip"]').exists()
    ? wrapper.get('[data-testid="live-chip"]').text()
    : null;
const toggles = (wrapper) =>
  wrapper.findAll('[data-testid^="sort-toggle-"]').map((b) => b.text());

describe("ChoresView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    watchHousehold.mockReturnValue(stop); // resetAllMocks cleared it
  });
  enableAutoUnmount(afterEach);

  it("follows the household's changes live: an edited chore updates its row and the filters stay", async () => {
    mockApi();
    const { wrapper, router } = await mountView("/chores?room=k&sort=title");

    expect(watchHousehold).toHaveBeenCalledOnce();
    const listener = watchHousehold.mock.calls[0][0];
    expect(listener).toMatchObject({ householdId: "h1", rooms: true });
    listener.onReady();
    await flushPromises();
    expect(chipText(wrapper)).toBe(enToday.today.live.on);
    expect(rowIds(wrapper)).toEqual(["a"]);

    mockApi([{ ...CHORES[0], title: "Chore a-renamed" }, ...CHORES.slice(1)]);
    await listener.onChange();
    await flushPromises();

    expect(rowIds(wrapper)).toEqual(["a-renamed"]);
    expect(router.currentRoute.value.query).toEqual({
      room: "k",
      sort: "title",
    });
  });

  it("lists every chore once with its details and room link, without the edit menu (R1)", async () => {
    mockApi();

    const { wrapper } = await mountView();

    expect(wrapper.get("h1").text()).toBe(en.title);
    expect(rowIds(wrapper)).toEqual(["a", "b", "c"]);
    const first = wrapper.get("li");
    expect(first.text()).toContain("10 min");
    expect(first.text()).toContain("Importance: Low");
    expect(first.get('[data-testid="due-badge"]').text()).toBe("Overdue");
    const room = first.get('[data-testid="chore-room"]');
    expect(room.text()).toBe("Kitchen");
    expect(room.attributes("href")).toBe("/rooms/k");
    expect(wrapper.find('[data-testid="chore-actions"]').exists()).toBe(false);
  });

  it("every row links to History filtered to its chore (R1, R2, R3)", async () => {
    mockApi();
    const { wrapper, router } = await mountView();

    const links = wrapper.findAll('[data-testid="chore-history-link"]');
    expect(links).toHaveLength(3);
    expect(links[0].text()).toBe("History");
    expect(links[1].attributes("href")).toBe("/history?choreId=b");

    const push = vi.spyOn(router, "push");
    await links[0].trigger("click");
    await settle(push);
    expect(router.currentRoute.value).toMatchObject({
      name: "history",
      query: { choreId: "a" },
    });
  });

  it("the History link reads Istoric in Romanian (R3)", async () => {
    mockApi();
    const { wrapper } = await mountView("/chores", "ro");

    expect(wrapper.get('[data-testid="chore-history-link"]').text()).toBe(
      "Istoric",
    );
  });

  it("follows the sort in the URL and shows it in the builder (R7)", async () => {
    mockApi();

    const { wrapper } = await mountView("/chores?sort=room,-minutes");

    expect(toggles(wrapper)).toEqual(["1. Room ↑", "2. Duration ↓"]);
    expect(rowIds(wrapper)).toEqual(["b", "c", "a"]);
  });

  it("adds a criterion and flips it, reordering at once and replacing the query (R6, R7)", async () => {
    mockApi();
    const { wrapper, router } = await mountView();
    const replace = vi.spyOn(router, "replace");
    const push = vi.spyOn(router, "push");
    // A navigation can wait for a lazy route component, longer than flushPromises.
    const navigated = async () => {
      await replace.mock.results.at(-1).value;
      await flushPromises();
    };

    await wrapper.get('[data-testid="sort-add"]').trigger("click");
    await flushPromises();
    await inBody('[data-testid="sort-add-importance"]').trigger("click");
    await navigated();
    await wrapper
      .get('[data-testid="sort-toggle-importance"]')
      .trigger("click");
    await navigated();

    expect(toggles(wrapper)).toEqual(["1. Due date ↑", "2. Importance ↓"]);
    expect(rowIds(wrapper)).toEqual(["b", "a", "c"]);
    expect(router.currentRoute.value.query.sort).toBe("due,-importance");
    expect(replace).toHaveBeenCalledTimes(2);
    expect(push).not.toHaveBeenCalled();
  });

  it("a failed load shows the reason, and Retry loads again (R9)", async () => {
    get.mockRejectedValue(new ApiError(500, "Internal server error"));
    const { wrapper } = await mountView();

    expect(wrapper.text()).toContain(en.error);
    expect(wrapper.text()).toContain(enErrors.errors.server);

    mockApi();
    await wrapper.get('[data-testid="chores-retry"]').trigger("click");
    await flushPromises();

    expect(rowIds(wrapper)).toEqual(["a", "b", "c"]);
  });

  it("with no chores shows the empty state (R9)", async () => {
    mockApi([]);

    const { wrapper } = await mountView();

    expect(wrapper.text()).toContain(en.empty);
    expect(wrapper.find("li").exists()).toBe(false);
  });

  describe("filters", () => {
    it("opened with filters in the URL, shows only the matching chores in the sort order (R4, R5)", async () => {
      mockApi();

      const { wrapper } = await mountView(
        "/chores?sort=-minutes&room=b&due=upcoming",
      );

      expect(rowIds(wrapper)).toEqual(["b", "c"]);
      expect(select(wrapper, "filter-room").text()).toContain("Bathroom");
      expect(
        wrapper.get('[data-testid="filter-due-upcoming"]').attributes(),
      ).toMatchObject({ role: "button", "aria-pressed": "true" });
    });

    it("a due chip and the assignee select filter at once and replace the query (R2, R3, R5, R8)", async () => {
      mockApi([
        ...CHORES,
        chore("d", { room: KITCHEN, due: "overdue", minutes: 15 }),
      ]);
      const { wrapper, router } = await mountView("/chores?sort=minutes");
      const replace = vi.spyOn(router, "replace");
      const push = vi.spyOn(router, "push");
      const overdue = () => wrapper.get('[data-testid="filter-due-overdue"]');

      expect(overdue().attributes()).toMatchObject({
        role: "button",
        "aria-pressed": "false",
      });
      await overdue().trigger("click");
      await settle(replace);
      expect(rowIds(wrapper)).toEqual(["a", "d"]);
      select(wrapper, "filter-assignee").vm.$emit("update:modelValue", "pool");
      await settle(replace);

      expect(rowIds(wrapper)).toEqual(["d"]);
      expect(router.currentRoute.value.query).toEqual({
        sort: "minutes",
        due: "overdue",
        assignee: "pool",
      });
      expect(overdue().attributes("aria-pressed")).toBe("true");
      expect(replace).toHaveBeenCalledTimes(2);
      expect(push).not.toHaveBeenCalled();
    });

    it("offers the shared pool first, then the members by name with the caller marked (R2)", async () => {
      mockApi();

      const { wrapper } = await mountView();

      expect(titles(wrapper, "filter-assignee")).toEqual([
        "Shared pool",
        "Ana (you)",
        "Bob",
      ]);
      expect(titles(wrapper, "filter-room")).toEqual(["Bathroom", "Kitchen"]);
    });

    it("a stale filter shows No longer available and an empty list; Clear filters keeps the sort (R6, R7)", async () => {
      mockApi();
      const { wrapper, router } = await mountView(
        "/chores?sort=room&due=bogus&room=gone",
      );
      const replace = vi.spyOn(router, "replace");

      expect(
        wrapper.findAll('[aria-pressed="true"]').map((chip) => chip.text()),
      ).toEqual([]);
      expect(select(wrapper, "filter-room").text()).toContain(
        "No longer available",
      );
      expect(wrapper.text()).toContain(en.filter.noMatch);
      expect(wrapper.find("li").exists()).toBe(false);

      await wrapper.get('[data-testid="filters-clear"]').trigger("click");
      await settle(replace);

      expect(rowIds(wrapper)).toEqual(["b", "c", "a"]);
      expect(router.currentRoute.value.query).toEqual({ sort: "room" });
    });
  });
});
