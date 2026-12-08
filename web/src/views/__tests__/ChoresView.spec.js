import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import enPages from "@/i18n/locales/pages/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";
import ChoresView from "../ChoresView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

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
  ...fields,
});
// The API's order: by due date.
const CHORES = [
  chore("a", {
    room: KITCHEN,
    nextDueAt: "2026-12-01T10:00:00.000Z",
    due: "overdue",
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
      : { timezone: "Europe/Bucharest" },
  );
}

// The menu is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function mountView(path = "/chores") {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push(path);
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  const wrapper = mount(ChoresView, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, router };
}

const rowIds = (wrapper) =>
  wrapper
    .findAll("li .text-body-1")
    .map((title) => title.text().replace("Chore ", ""));
const toggles = (wrapper) =>
  wrapper.findAll('[data-testid^="sort-toggle-"]').map((b) => b.text());

describe("ChoresView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  enableAutoUnmount(afterEach);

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
});
