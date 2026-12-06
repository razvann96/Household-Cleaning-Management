import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/rooms/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";
import RoomView from "../RoomView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const ROOM = {
  id: "a",
  name: "Cooking corner",
  type: "kitchen",
  appliances: [
    { type: "fridge", name: "" },
    { type: "oven", name: "Old oven" },
  ],
};
const CHORE = {
  id: "c1",
  title: "Defrost it all",
  room: { id: "a", name: "Cooking corner" },
  recurrence: { type: "elastic", everyDays: 7 },
  minutes: 15,
  effort: 2,
  lastDoneAt: "2026-12-01T12:00:00.000Z", // mid-day: the date does not depend on the machine's zone
  due: "overdue",
};

function mockApi({ rooms = [ROOM], chores = [CHORE] } = {}) {
  get.mockImplementation(async (path) => {
    if (path === "/households/h1/rooms") {
      return rooms;
    }
    return path === "/households/h1/chores"
      ? chores
      : { timezone: "Europe/Bucharest" };
  });
}

async function mountView(roomId) {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push(`/rooms/${roomId}`);
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  return mount(RoomView, {
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
}

describe("RoomView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the room's name, appliances and a chore row with its details and due badge", async () => {
    mockApi();

    const wrapper = await mountView("a");
    await flushPromises();

    expect(wrapper.get("h1").text()).toBe("Cooking corner");
    expect(wrapper.text()).toContain("Fridge"); // empty name: the catalog name
    expect(wrapper.text()).toContain("Old oven");
    const row = wrapper.get("li").text();
    expect(row).toContain("Defrost it all");
    expect(row).toContain("15 min");
    expect(row).toContain("Effort 2/3");
    expect(row).toContain("Every 7 days");
    expect(row).toContain("Dec 1, 2026");
    expect(wrapper.get('[data-testid="due-badge"]').text()).toBe("Overdue");
  });

  it("shows loading, not the not-found heading, on the first render and while pending", async () => {
    get.mockReturnValue(new Promise(() => {}));

    const wrapper = await mountView("a");
    expect(wrapper.get("h1").text()).not.toBe(en.rooms.notFound.title);
    await flushPromises();

    expect(wrapper.get('[role="status"]').text()).toBe("Loading…");
    expect(wrapper.get("h1").text()).not.toBe(en.rooms.notFound.title);
  });

  it("shows not-found with a link back to Rooms for an unknown room", async () => {
    mockApi();

    const wrapper = await mountView("zzz");
    await flushPromises();

    expect(wrapper.get("h1").text()).toBe(en.rooms.notFound.title);
    expect(wrapper.text()).toContain(en.rooms.notFound.message);
    expect(wrapper.get('a[href="/rooms"]').text()).toBe(en.rooms.notFound.back);
  });
});
