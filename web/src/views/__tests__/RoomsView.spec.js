import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/rooms/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";
import RoomsView from "../RoomsView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const ROOMS = [
  { id: "a", name: "Cooking corner", type: "kitchen", appliances: ["oven"] },
  { id: "b", name: "Wash room", type: "bathroom", appliances: [] },
];
const CHORES = [
  { id: "c1", room: { id: "a", name: "Cooking corner" } },
  { id: "c2", room: { id: "a", name: "Cooking corner" } },
];

function mockApi(rooms) {
  get.mockImplementation(async (path) => {
    if (path === "/households/h1/rooms") {
      return rooms;
    }
    return path === "/households/h1/chores"
      ? CHORES
      : { timezone: "Europe/Bucharest" };
  });
}

async function mountView() {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push("/rooms");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  return mount(RoomsView, {
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
}

describe("RoomsView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows a card per room with its translated type and counts, linking to the room", async () => {
    mockApi(ROOMS);

    const wrapper = await mountView();
    await flushPromises();

    const cards = wrapper.findAll("a");
    expect(cards).toHaveLength(2);
    expect(cards[0].attributes("href")).toBe("/rooms/a");
    expect(cards[0].text()).toContain("Cooking corner");
    expect(cards[0].text()).toContain("Kitchen");
    expect(cards[0].text()).toContain("1 appliance");
    expect(cards[0].text()).toContain("2 chores");
    expect(cards[1].attributes("href")).toBe("/rooms/b");
    expect(cards[1].text()).toContain("Bathroom");
    expect(cards[1].text()).toContain("no appliances");
    expect(cards[1].text()).toContain("no chores");
  });

  it("shows loading on the first render and while the request is pending", async () => {
    get.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountView();
    expect(wrapper.get('[role="status"]').exists()).toBe(true);
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe("Loading…");
    expect(wrapper.find("a").exists()).toBe(false);
  });

  it("shows the empty state for a household without rooms", async () => {
    mockApi([]);

    const wrapper = await mountView();
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe(en.rooms.empty);
  });

  it("shows the translated error for a 500, never the API message", async () => {
    get.mockRejectedValue(new ApiError(500, "internal secret detail"));

    const wrapper = await mountView();
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(en.rooms.error.load);
    expect(wrapper.text()).not.toContain("internal secret detail");
  });
});
