import { mdiSilverwareForkKnife } from "@mdi/js";
import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VSelect } from "vuetify/components";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/rooms/en.json";
import enToday from "@/i18n/locales/today/en.json";
import { watchHousehold } from "@/householdListener.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";
import RoomsView from "../RoomsView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}));
// No real Firestore (TEST-5): the tests call the listener callbacks themselves.
vi.mock("@/householdListener.js");
const stop = vi.fn();

// The dialog is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function openForm(wrapper, type) {
  await wrapper.get('[data-testid="add-room"]').trigger("click");
  await flushPromises();
  await wrapper.findComponent(VSelect).setValue(type);
  await flushPromises();
}

async function save(name) {
  await inBody('[data-testid="room-name"] input').setValue(name);
  await inBody('[data-testid="room-save"]').trigger("click");
  await flushPromises();
}

const ROOMS = [
  { id: "a", name: "Cooking corner", type: "kitchen", appliances: ["oven"] },
  { id: "b", name: "Wash room", type: "bathroom", appliances: [] },
];
const CHORES = [
  { id: "c1", room: { id: "a", name: "Cooking corner" } },
  { id: "c2", room: { id: "a", name: "Cooking corner" } },
];

function mockApi(rooms, chores = CHORES) {
  get.mockImplementation(async (path) => {
    if (path === "/households/h1/rooms") {
      return rooms;
    }
    return path === "/households/h1/chores"
      ? chores
      : { timezone: "Europe/Bucharest" };
  });
}

async function mountView(locale = "en") {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push("/rooms");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  useAuthStore(pinia).user = { uid: "u1" };
  return mount(RoomsView, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
    },
  });
}

describe("RoomsView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    watchHousehold.mockReturnValue(stop); // resetAllMocks cleared it
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  // Mounted with attachTo: unmount, so no app or overlay listener outlives its test (TEST-4).
  enableAutoUnmount(afterEach);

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

  it("shows the room-type icon and the overdue and due-today counts with the need edge", async () => {
    const room = (id) => ({ id, name: id });
    mockApi(ROOMS, [
      { id: "c1", room: room("a"), due: "overdue" },
      { id: "c2", room: room("a"), due: "overdue" },
      { id: "c3", room: room("a"), due: "today" },
      { id: "c4", room: room("b"), due: "upcoming" },
    ]);

    const wrapper = await mountView();
    await flushPromises();

    const cards = wrapper.findAll(".v-card");
    expect(cards[0].find(".v-card-title svg path").attributes("d")).toBe(
      mdiSilverwareForkKnife,
    );
    expect(cards[0].get('[data-testid="room-need"]').text()).toBe(
      "2 overdue · 1 today",
    );
    expect(cards[0].classes()).toContain("need-overdue");
    expect(cards[1].find('[data-testid="room-need"]').exists()).toBe(false);
    expect(cards[1].classes()).not.toContain("need-overdue");
    expect(cards[1].classes()).not.toContain("need-today");
  });

  it('cuts a long room name with "…" and keeps it whole in the title', async () => {
    const name = "A".repeat(60);
    mockApi([{ id: "a", name, type: "kitchen", appliances: [] }], []);

    const wrapper = await mountView();
    await flushPromises();

    const title = wrapper.get(".v-card-title");
    const span = title.get('[data-testid="room-card-name"]');
    expect(span.classes()).toContain("text-truncate");
    expect(span.attributes("title")).toBe(name);
    expect(span.text()).toBe(name);
    expect(title.find("svg path").attributes("d")).toBe(mdiSilverwareForkKnife);
  });

  it('writes 20 appliances, chores and overdue chores with "de" in Romanian', async () => {
    const room = { id: "a", name: "Bucătărie", type: "kitchen" };
    mockApi(
      [{ ...room, appliances: Array.from({ length: 20 }, () => "oven") }],
      Array.from({ length: 20 }, (_, i) => ({
        id: `c${i}`,
        room,
        due: "overdue",
      })),
    );

    const wrapper = await mountView("ro");
    await flushPromises();

    const card = wrapper.get(".v-card");
    expect(card.text()).toContain("20 de aparate");
    expect(card.text()).toContain("20 de treburi");
    expect(card.get('[data-testid="room-need"]').text()).toBe(
      "20 de întârziate",
    );
  });

  it("shows each room's freshness and its level tint, and no score without scheduled chores", async () => {
    const room = (id) => ({ id, name: id });
    mockApi(ROOMS, [
      { id: "c1", room: room("a"), due: "overdue", importance: 3 },
      { id: "c2", room: room("a"), due: "upcoming", importance: 1 },
      { id: "c3", room: room("b"), due: null },
    ]);

    const wrapper = await mountView();
    await flushPromises();

    const cards = wrapper.findAll(".v-card");
    expect(cards[0].get('[data-testid="room-freshness"]').text()).toBe(
      "25 % · Needs attention",
    );
    expect(cards[0].classes()).toEqual(
      expect.arrayContaining(["fresh-tint", "fresh-attention"]),
    );
    expect(cards[1].get('[data-testid="room-freshness"]').text()).toBe(
      "No scheduled chores",
    );
    expect(cards[1].classes()).not.toContain("fresh-tint");
  });

  it("shows the whole home's freshness over all chores and the rooms needing attention", async () => {
    const room = (id) => ({ id, name: id });
    mockApi(ROOMS, [
      { id: "c1", room: room("a"), due: "upcoming", importance: 2 },
      { id: "c2", room: room("a"), due: "upcoming", importance: 2 },
      { id: "c3", room: room("b"), due: "overdue", importance: 2 },
    ]);

    const wrapper = await mountView();
    await flushPromises();

    const home = wrapper.get('[data-testid="home-freshness"]');
    expect(home.text()).toContain("Whole home");
    expect(home.text()).toContain("67 % · Okay"); // weighted over the chores, not 50 (the rooms' mean)
    expect(home.text()).toContain("1 room needs attention");
    expect(wrapper.findAll("a")).toHaveLength(2);
  });

  it("lists the rooms without scores or the home card when the chores fail to load", async () => {
    get.mockImplementation(async (path) => {
      if (path === "/households/h1/chores") {
        throw new ApiError(500, "boom");
      }
      return path === "/households/h1/rooms"
        ? ROOMS
        : { timezone: "Europe/Bucharest" };
    });

    const wrapper = await mountView();
    await flushPromises();

    expect(wrapper.findAll(".v-card")).toHaveLength(2);
    expect(wrapper.find('[data-testid="room-freshness"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="home-freshness"]').exists()).toBe(false);
    expect(wrapper.find(".fresh-tint").exists()).toBe(false);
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

    expect(wrapper.get('[role="alert"]').text()).toBe(
      `${en.rooms.error.load} ${enErrors.errors.server}`,
    );
    expect(wrapper.text()).not.toContain("internal secret detail");
  });

  it("says why the rooms could not be loaded: a 403 shows the forbidden reason", async () => {
    get.mockRejectedValue(new ApiError(403, "Forbidden"));

    const wrapper = await mountView();
    await flushPromises();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      `${en.rooms.error.load} ${enErrors.errors.forbidden}`,
    );
  });

  it("offers Add room with no rooms and suggests the picked type's name", async () => {
    mockApi([]);
    const wrapper = await mountView();
    await flushPromises();

    await openForm(wrapper, "bathroom");

    expect(inBody('[data-testid="room-name"] input').element.value).toBe(
      "Bathroom",
    );
  });

  it("creates the room with the trimmed name and opens its page", async () => {
    mockApi(ROOMS);
    post.mockResolvedValue({ id: "n1", name: "Baie", type: "bathroom" });
    const wrapper = await mountView();
    await flushPromises();

    await openForm(wrapper, "bathroom");
    await save("  Baie  ");

    expect(post).toHaveBeenCalledWith("/households/h1/rooms", {
      type: "bathroom",
      name: "Baie",
      locale: "en",
    });
    // The room route loads its page lazily.
    await vi.waitFor(() =>
      expect(wrapper.vm.$router.currentRoute.value.path).toBe("/rooms/n1"),
    );
  });

  it("shows the name message for a blank name and sends nothing", async () => {
    mockApi(ROOMS);
    const wrapper = await mountView();
    await flushPromises();

    await openForm(wrapper, "bathroom");
    await save("   ");

    expect(document.body.textContent).toContain(en.rooms.form.error.name);
    expect(post).not.toHaveBeenCalled();
  });

  it("shows the save error with the invalid reason for a 400 that names no shown field", async () => {
    mockApi(ROOMS);
    post.mockRejectedValue(
      new ApiError(400, "Invalid room", { type: "developer text" }),
    );
    const wrapper = await mountView();
    await flushPromises();

    await openForm(wrapper, "bathroom");
    await save("Baie");

    expect(document.body.textContent).toContain(
      `${en.rooms.form.error.save} ${enErrors.errors.invalid}`,
    );
    expect(document.body.textContent).not.toContain("developer text");
  });

  it("shows the save error on a 409 and keeps the rooms unchanged", async () => {
    mockApi(ROOMS);
    post.mockRejectedValue(new ApiError(409, "conflict"));
    const wrapper = await mountView();
    await flushPromises();

    await openForm(wrapper, "bathroom");
    await save("Baie");

    expect(document.body.textContent).toContain(en.rooms.form.error.save);
    expect(useRoomsStore().rooms).toEqual(ROOMS);
    expect(wrapper.vm.$router.currentRoute.value.path).toBe("/rooms");
  });

  describe("live updates", () => {
    const chipText = (wrapper) =>
      wrapper.find('[data-testid="live-chip"]').exists()
        ? wrapper.get('[data-testid="live-chip"]').text()
        : null;

    it("listens to the household's chores and rooms once loaded, shows a new room without the loading state, and stops on an error", async () => {
      mockApi(ROOMS);
      const wrapper = await mountView();
      await flushPromises();

      expect(watchHousehold).toHaveBeenCalledOnce();
      const listener = watchHousehold.mock.calls[0][0];
      expect(listener).toMatchObject({ householdId: "h1", rooms: true });
      expect(chipText(wrapper)).toBeNull();
      listener.onReady();
      await flushPromises();
      expect(chipText(wrapper)).toBe(enToday.today.live.on);

      const PANTRY = {
        id: "p",
        name: "Pantry",
        type: "kitchen",
        appliances: [],
      };
      mockApi([...ROOMS, PANTRY]);
      const refreshing = listener.onChange();
      await wrapper.vm.$nextTick();
      expect(wrapper.find(".v-progress-circular").exists()).toBe(false);
      await refreshing;
      await flushPromises();
      expect(wrapper.findAll("a").map((card) => card.text())).toEqual([
        expect.stringContaining("Cooking corner"),
        expect.stringContaining("Wash room"),
        expect.stringContaining("Pantry"),
      ]);
      expect(watchHousehold).toHaveBeenCalledOnce(); // a refresh keeps the listeners

      listener.onError(new Error("permission-denied"));
      await flushPromises();
      expect(chipText(wrapper)).toBe(enToday.today.live.paused);
      expect(stop).toHaveBeenCalledOnce();
    });

    it("stops listening on unmount", async () => {
      mockApi(ROOMS);
      const wrapper = await mountView();
      await flushPromises();
      expect(stop).not.toHaveBeenCalled();

      wrapper.unmount();

      expect(stop).toHaveBeenCalledOnce();
    });

    it("stops on a household switch and listens to the new household after its load", async () => {
      mockApi(ROOMS);
      await mountView();
      await flushPromises();
      const rooms = useRoomsStore();

      rooms.reset(); // as HouseholdSwitcher does
      await flushPromises();
      expect(stop).toHaveBeenCalledOnce();

      get.mockResolvedValue(ROOMS);
      useHouseholdStore().householdIds = ["h2"];
      await rooms.load();
      await flushPromises();

      expect(get).toHaveBeenLastCalledWith("/households/h2/rooms");
      expect(watchHousehold).toHaveBeenCalledTimes(2);
      expect(watchHousehold.mock.lastCall[0].householdId).toBe("h2");
    });
  });
});
