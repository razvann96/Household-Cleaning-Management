import { mdiFridgeOutline, mdiSilverwareForkKnife } from "@mdi/js";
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
import { ApiError, del, get, patch, post } from "@/api/http.js";
import ApplianceDeleteDialog from "@/components/ApplianceDeleteDialog.vue";
import ApplianceFormDialog from "@/components/ApplianceFormDialog.vue";
import ChoreDeleteDialog from "@/components/ChoreDeleteDialog.vue";
import ChoreFormDialog from "@/components/ChoreFormDialog.vue";
import ChoreMoreOptions from "@/components/ChoreMoreOptions.vue";
import ChoreRepeatFields from "@/components/ChoreRepeatFields.vue";
import RoomDeleteDialog from "@/components/RoomDeleteDialog.vue";
import catalog from "@/i18n/locales/catalog/en.json";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/rooms/en.json";
import enToday from "@/i18n/locales/today/en.json";
import { watchHousehold } from "@/householdListener.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";
import RoomView from "../RoomView.vue";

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

// The dialogs are teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function rename(wrapper, name) {
  await wrapper.get('[data-testid="rename-room"]').trigger("click");
  await flushPromises();
  await inBody('[data-testid="room-name"] input').setValue(name);
  await inBody('[data-testid="room-save"]').trigger("click");
  await flushPromises();
}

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

const MEMBERS = { u1: { name: "Ana", role: "owner" } };

function mockApi({ rooms = [ROOM], chores = [CHORE] } = {}) {
  get.mockImplementation(async (path) => {
    if (path === "/households/h1/rooms") {
      return rooms;
    }
    return path === "/households/h1/chores"
      ? chores
      : { timezone: "Europe/Bucharest", members: MEMBERS };
  });
}

async function mountView(roomId, query = "") {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push(`/rooms/${roomId}${query}`);
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  useAuthStore(pinia).user = { uid: "u1" };
  const wrapper = mount(RoomView, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  wrapper.router = router; // the sort tests read the URL query
  return wrapper;
}

describe("RoomView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    watchHousehold.mockReturnValue(stop); // resetAllMocks cleared it
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  // Mounted with attachTo: unmount, so no app or overlay listener outlives its test (TEST-4).
  enableAutoUnmount(afterEach);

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

  it("shows the room-type and appliance icons, and an icon on each action button with its text", async () => {
    mockApi();

    const wrapper = await mountView("a");
    await flushPromises();

    expect(wrapper.get("h1 svg path").attributes("d")).toBe(
      mdiSilverwareForkKnife,
    );
    expect(wrapper.get("h1").text()).toBe("Cooking corner");
    expect(
      wrapper.get('[data-testid="appliance-fridge"] svg path').attributes("d"),
    ).toBe(mdiFridgeOutline);
    for (const [id, text] of [
      ["rename-room", "Rename"],
      ["delete-room", "Delete"],
      ["add-appliance", "Add appliance"],
      ["add-chore", "Add chore"],
    ]) {
      const button = wrapper.get(`[data-testid="${id}"]`);
      expect(button.find("svg").exists()).toBe(true);
      expect(button.text()).toBe(text);
    }
  });

  it("shows the room's freshness under its buttons, or no scheduled chores without a tint", async () => {
    mockApi({
      chores: [
        { ...CHORE, importance: 3 },
        { ...CHORE, id: "c2", due: "upcoming", importance: 1 },
      ],
    });
    const wrapper = await mountView("a");
    await flushPromises();

    const line = wrapper.get('[data-testid="freshness-line"]');
    expect(line.text()).toBe("25 % · Needs attention");
    expect(line.classes()).toContain("fresh-attention");
    expect(line.element.tagName).not.toBe("A");

    wrapper.unmount();
    mockApi({ chores: [{ ...CHORE, due: null }] });
    const unscheduled = await mountView("a");
    await flushPromises();

    const none = unscheduled.get('[data-testid="freshness-line"]');
    expect(none.text()).toBe("No scheduled chores");
    expect(none.classes()).not.toContain("fresh-tint");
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

  it("renames the room: the title and the chores' room name change at once", async () => {
    mockApi();
    patch.mockResolvedValue({ ...ROOM, name: "Living" });
    const wrapper = await mountView("a");
    await flushPromises();

    await rename(wrapper, "Living");

    expect(patch).toHaveBeenCalledWith("/households/h1/rooms/a", {
      name: "Living",
    });
    expect(wrapper.get("h1").text()).toBe("Living");
    expect(useChoresStore().byRoom("a")[0].room.name).toBe("Living");
  });

  it("checks the room name when the field loses focus, clears the error once valid, and sends nothing", async () => {
    mockApi();
    const wrapper = await mountView("a");
    await flushPromises();
    await wrapper.get('[data-testid="rename-room"]').trigger("click");
    await flushPromises();
    const field = inBody('[data-testid="room-name"]');
    const input = inBody('[data-testid="room-name"] input');

    await input.setValue("");
    expect(field.text()).not.toContain(en.rooms.form.error.name);
    await input.trigger("blur");
    await flushPromises();
    expect(field.text()).toContain(en.rooms.form.error.name);
    expect(patch).not.toHaveBeenCalled();

    await input.setValue("Living");
    expect(field.text()).toContain(en.rooms.form.error.name); // typing alone
    await input.trigger("blur");
    await flushPromises();
    expect(field.text()).not.toContain(en.rooms.form.error.name);
  });

  it("shows the translated name message when the API rejects the name", async () => {
    mockApi();
    patch.mockRejectedValue(
      new ApiError(400, "name too long", { name: "developer text" }),
    );
    const wrapper = await mountView("a");
    await flushPromises();

    await rename(wrapper, "Living");

    const field = inBody('[data-testid="room-name"]');
    expect(field.text()).toContain(en.rooms.form.error.name);
    expect(document.body.textContent).not.toContain("developer text");
    expect(document.body.textContent).not.toContain(enErrors.errors.invalid);
    expect(wrapper.get("h1").text()).toBe("Cooking corner");
  });

  it("says why a rename failed: a 404 shows the not-found reason in the dialog", async () => {
    mockApi();
    patch.mockRejectedValue(new ApiError(404, "Room not found"));
    const wrapper = await mountView("a");
    await flushPromises();

    await rename(wrapper, "Living");

    expect(document.body.textContent).toContain(
      `${en.rooms.form.error.save} ${enErrors.errors.notFound}`,
    );
  });

  it("deletes a room with its chore after confirming, then opens Rooms without a not-found flash", async () => {
    mockApi();
    del.mockResolvedValue(null);
    const wrapper = await mountView("a");
    await flushPromises();
    const titles = [];
    const observer = new MutationObserver(() =>
      titles.push(wrapper.get("h1").text()),
    );
    observer.observe(wrapper.element, {
      subtree: true,
      childList: true,
      characterData: true,
    });

    await wrapper.get('[data-testid="delete-room"]').trigger("click");
    await flushPromises();
    const confirm = inBody('[data-testid="confirm-delete"]');
    expect(confirm.text()).toBe("Delete room and 1 chore");
    await confirm.trigger("click");
    await flushPromises();

    expect(del).toHaveBeenCalledWith("/households/h1/rooms/a?cascade=true");
    // The rooms route loads its page lazily.
    await vi.waitFor(() =>
      expect(wrapper.vm.$router.currentRoute.value.path).toBe("/rooms"),
    );
    expect(useRoomsStore().roomById("a")).toBeUndefined();
    observer.disconnect();
    expect(titles.length).toBeGreaterThan(0);
    expect(titles).not.toContain(en.rooms.notFound.title);
  });

  it("keeps the dialog open with the new count when the API reports chores the page did not show", async () => {
    let choreLoads = 0;
    get.mockImplementation(async (path) => {
      if (path === "/households/h1/rooms") {
        return [ROOM];
      }
      if (path === "/households/h1/chores") {
        choreLoads += 1;
        return choreLoads === 1 ? [] : [CHORE]; // added elsewhere meanwhile
      }
      return { timezone: "Europe/Bucharest" };
    });
    del.mockRejectedValue(new ApiError(409, "room has chores"));
    const wrapper = await mountView("a");
    await flushPromises();

    await wrapper.get('[data-testid="delete-room"]').trigger("click");
    await flushPromises();
    await inBody('[data-testid="confirm-delete"]').trigger("click");
    await flushPromises();

    expect(del).toHaveBeenCalledExactlyOnceWith("/households/h1/rooms/a");
    expect(wrapper.findComponent(RoomDeleteDialog).props("modelValue")).toBe(
      true,
    );
    expect(inBody('[data-testid="confirm-delete"]').text()).toBe(
      "Delete room and 1 chore",
    );
    expect(useRoomsStore().roomById("a")).toEqual(ROOM);
    expect(wrapper.vm.$router.currentRoute.value.path).toBe("/rooms/a");
  });

  describe("chores", () => {
    const field = (name) => inBody(`[data-testid="chore-${name}"]`);
    const input = (name) => inBody(`[data-testid="chore-${name}"] input`);
    const choreDialogOpen = (wrapper) =>
      wrapper.findComponent(ChoreFormDialog).props("modelValue");

    async function click(target) {
      await target.trigger("click");
      await flushPromises();
    }

    async function save() {
      await click(field("save"));
    }

    // Every test uses the first row's menu: inBody takes the first match.
    async function openMenu(wrapper, action) {
      await click(wrapper.get('[data-testid="chore-actions"]'));
      await click(inBody(`[data-testid="${action}-chore"]`));
    }

    const deleteDialogOpen = (wrapper) =>
      wrapper.findComponent(ChoreDeleteDialog).props("modelValue");

    it("checks a chore field when it loses focus: only that field shows its error", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));

      await input("minutes").setValue("0");
      await input("minutes").trigger("blur");
      await flushPromises();

      expect(field("minutes").text()).toContain(
        en.rooms.chore.form.error.minutes,
      );
      expect(field("title").text()).not.toContain(
        en.rooms.chore.form.error.title,
      );
      expect(post).not.toHaveBeenCalled();
    });

    it("shows the title error on the first blur of a new dialog and starts clean when reopened", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));

      await input("title").trigger("blur");
      await flushPromises();
      expect(field("title").text()).toContain(en.rooms.chore.form.error.title);
      expect(field("minutes").text()).not.toContain(
        en.rooms.chore.form.error.minutes,
      );
      expect(sectionOpen()).toBe(false);

      await wrapper
        .findComponent(ChoreFormDialog)
        .vm.$emit("update:modelValue", false);
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));
      expect(field("title").text()).not.toContain(
        en.rooms.chore.form.error.title,
      );
    });

    // The "More options" section of the chore dialog.
    const sectionOpen = () =>
      document.body.querySelector(".v-expansion-panel--active") !== null;
    const selected = (name) => field(name).classes().includes("v-btn--active");
    const selectionText = (name) =>
      inBody(`[data-testid="chore-${name}"] .v-select__selection-text`).text();
    const applianceSelect = (wrapper) =>
      wrapper.findComponent(ChoreMoreOptions).findAllComponents(VSelect).at(1);
    // The shown select of the fixed fields: the week interval or the day of the month.
    const fixedSelect = (wrapper) =>
      wrapper.findComponent(ChoreRepeatFields).findComponent(VSelect);
    // A select of the fixed fields by its test ID: chore-<name>.
    const selectById = (wrapper, name) =>
      wrapper
        .findAllComponents(VSelect)
        .find((select) => select.attributes("data-testid") === `chore-${name}`);

    // A picked due day is checked against the household's today: the clock is fixed to 2026-12-07.
    function fixToday() {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-07T10:00:00Z"));
    }
    afterEach(() => {
      vi.useRealTimers();
    });

    // Sort on the Room page (room-chores-sort): the criteria live in the URL query `sort`.
    const SORTABLE = [
      {
        ...CHORE,
        id: "s1",
        title: "Alpha",
        minutes: 10,
        nextDueAt: "2026-12-10T00:00:00.000Z",
      },
      {
        ...CHORE,
        id: "s2",
        title: "Bravo",
        minutes: 40,
        nextDueAt: "2026-12-08T00:00:00.000Z",
      },
      {
        ...CHORE,
        id: "s3",
        title: "Charlie",
        minutes: 25,
        nextDueAt: "2026-12-09T00:00:00.000Z",
      },
    ];
    const titles = (wrapper) =>
      wrapper
        .findAll('[data-testid="chore-actions"]')
        .map((button) => button.attributes("aria-label"));
    const order = (wrapper) =>
      titles(wrapper).map((label) =>
        ["Alpha", "Bravo", "Charlie"].find((name) => label.includes(name)),
      );

    it("shows the sort builder with due ascending and the rows in due order; no builder without chores (R1, R3)", async () => {
      mockApi({ chores: SORTABLE });
      const wrapper = await mountView("a");
      await flushPromises();

      expect(wrapper.get('[data-testid="sort-toggle-due"]').text()).toContain(
        "1. Due",
      );
      expect(wrapper.get('[data-testid="sort-toggle-due"]').text()).toContain(
        "↑",
      );
      expect(order(wrapper)).toEqual(["Bravo", "Charlie", "Alpha"]);

      mockApi({ chores: [] });
      const empty = await mountView("a");
      await flushPromises();
      expect(empty.find('[data-testid="sort-toggle-due"]').exists()).toBe(
        false,
      );
      expect(empty.find('[data-testid="sort-add"]').exists()).toBe(false);
    });

    it("orders by the URL query, and a click on a toggle replaces the sort and keeps the other query keys (R2, R4)", async () => {
      mockApi({ chores: SORTABLE });
      const wrapper = await mountView("a", "?sort=-minutes&x=1");
      await flushPromises();
      const length = history.length;

      expect(order(wrapper)).toEqual(["Bravo", "Charlie", "Alpha"]);
      const replace = vi.spyOn(wrapper.router, "replace");
      await click(wrapper.get('[data-testid="sort-toggle-minutes"]'));
      await replace.mock.results[0].value; // the navigation finishes after the click
      await flushPromises();

      expect(wrapper.router.currentRoute.value.query).toEqual({
        sort: "minutes",
        x: "1",
      });
      expect(wrapper.router.currentRoute.value.params.roomId).toBe("a");
      expect(order(wrapper)).toEqual(["Alpha", "Charlie", "Bravo"]);
      expect(history.length).toBe(length);
    });

    it("ignores the room key: it is not shown, not offered and falls back to the default (R5)", async () => {
      mockApi({ chores: SORTABLE });
      const wrapper = await mountView("a", "?sort=room,-importance");
      await flushPromises();

      expect(
        wrapper.get('[data-testid="sort-toggle-importance"]').text(),
      ).toContain("1. Importance");
      expect(wrapper.find('[data-testid="sort-toggle-room"]').exists()).toBe(
        false,
      );
      await click(wrapper.get('[data-testid="sort-add"]'));
      expect(
        document.body.querySelector('[data-testid="sort-add-room"]'),
      ).toBeNull();
      expect(
        document.body.querySelector('[data-testid="sort-add-minutes"]'),
      ).not.toBeNull();
    });

    it("keeps the sort for a new chore and moves the focus after a delete in the shown order (R6)", async () => {
      del.mockResolvedValue(null);
      post.mockResolvedValue({
        ...CHORE,
        id: "c9",
        title: "Delta",
        minutes: 90,
        nextDueAt: "2026-12-20T00:00:00.000Z",
      });
      mockApi({ rooms: [{ ...ROOM, choreCount: 3 }], chores: SORTABLE });
      const wrapper = await mountView("a", "?sort=-minutes");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Delta");
      await save();
      expect(titles(wrapper)[0]).toContain("Delta");

      // Shown: Delta, Bravo, Charlie, Alpha. Deleting Bravo (index 1) focuses Charlie.
      await click(wrapper.findAll('[data-testid="chore-actions"]')[1]);
      await click(inBody('[data-testid="delete-chore"]'));
      await click(inBody('[data-testid="confirm-chore-delete"]'));

      expect(del).toHaveBeenCalledExactlyOnceWith("/households/h1/chores/s2");
      expect(document.activeElement).toBe(
        wrapper.findAll('[data-testid="chore-actions"]')[1].element,
      );
      expect(document.activeElement.getAttribute("aria-label")).toContain(
        "Charlie",
      );
    });

    // Filters on the Room page (room-chores-filters): assignee and due, in the URL beside `sort`.
    const FILTERABLE = [
      { ...SORTABLE[0], due: "overdue", assignee: null },
      { ...SORTABLE[1], due: "overdue", assignee: null },
      { ...SORTABLE[2], due: "today", assignee: "u1" },
      {
        ...SORTABLE[0],
        id: "o1",
        title: "Alpha elsewhere",
        room: { id: "b", name: "Other" },
        due: "overdue",
        assignee: null,
      },
    ];
    // A click on a button that replaces the query: wait for the navigation to finish.
    async function clickNav(wrapper, testId) {
      const replace = vi.spyOn(wrapper.router, "replace");
      await click(wrapper.get(`[data-testid="${testId}"]`));
      await replace.mock.results.at(-1).value;
      await flushPromises();
    }
    const queryOf = (wrapper) => wrapper.router.currentRoute.value.query;

    it("shows the assignee select and due chips without a room select, only when the room has chores (R1, R2)", async () => {
      mockApi({ chores: FILTERABLE });
      const wrapper = await mountView("a");
      await flushPromises();

      expect(wrapper.find('[data-testid="filter-assignee"]').exists()).toBe(
        true,
      );
      expect(wrapper.find('[data-testid="filter-due-overdue"]').exists()).toBe(
        true,
      );
      expect(wrapper.find('[data-testid="filter-room"]').exists()).toBe(false);

      mockApi({ chores: [] });
      const empty = await mountView("a");
      await flushPromises();
      expect(empty.find('[data-testid="filter-assignee"]').exists()).toBe(
        false,
      );
      expect(empty.find('[data-testid="filter-due-overdue"]').exists()).toBe(
        false,
      );
    });

    it("lists this room's matching chores in sort order and ignores a room in the URL, keeping it after a click (R3, R4)", async () => {
      mockApi({ chores: FILTERABLE });
      const wrapper = await mountView(
        "a",
        "?assignee=pool&due=overdue&sort=-minutes&room=x",
      );
      await flushPromises();

      expect(order(wrapper)).toEqual(["Bravo", "Alpha"]);
      const replace = vi.spyOn(wrapper.router, "replace");
      await click(wrapper.get('[data-testid="filter-due-today"]'));
      await replace.mock.results[0].value;
      await flushPromises();
      expect(queryOf(wrapper)).toEqual({
        assignee: "pool",
        due: "overdue,today",
        sort: "-minutes",
        room: "x",
      });
      expect(order(wrapper)).toEqual(["Bravo", "Alpha"]);
    });

    it("replaces the query on a chip click and shows an unknown assignee as no longer available (R4, R5)", async () => {
      mockApi({ chores: FILTERABLE });
      const wrapper = await mountView("a", "?sort=minutes&x=1");
      await flushPromises();
      const length = history.length;

      const replace = vi.spyOn(wrapper.router, "replace");
      await click(wrapper.get('[data-testid="filter-due-today"]'));
      await replace.mock.results[0].value;
      await flushPromises();
      expect(queryOf(wrapper)).toEqual({
        sort: "minutes",
        x: "1",
        due: "today",
      });
      expect(order(wrapper)).toEqual(["Charlie"]);
      expect(history.length).toBe(length);

      const stale = await mountView("a", "?due=bogus&assignee=gone");
      await flushPromises();
      expect(stale.get('[data-testid="filter-assignee"]').text()).toContain(
        "No longer available",
      );
      expect(stale.find('[data-testid="room-filters-empty"]').exists()).toBe(
        true,
      );
      expect(
        stale
          .get('[data-testid="filter-due-overdue"]')
          .attributes("aria-pressed"),
      ).toBe("false");
    });

    it("shows an empty state with Clear filters that keeps the sort, and focuses the next shown row after a delete (R6, R7)", async () => {
      del.mockResolvedValue(null);
      mockApi({ chores: FILTERABLE });
      const wrapper = await mountView("a", "?assignee=u1&sort=minutes");
      await flushPromises();
      expect(order(wrapper)).toEqual(["Charlie"]);

      await clickNav(wrapper, "filter-due-overdue");
      expect(wrapper.find('[data-testid="room-filters-empty"]').exists()).toBe(
        true,
      );
      expect(wrapper.find('[data-testid="sort-toggle-minutes"]').exists()).toBe(
        true,
      );
      await clickNav(wrapper, "filters-clear");
      expect(queryOf(wrapper)).toEqual({ sort: "minutes" });
      expect(order(wrapper)).toEqual(["Alpha", "Charlie", "Bravo"]);

      await clickNav(wrapper, "filter-due-overdue");
      // Shown: Alpha, Bravo. Deleting Alpha focuses Bravo.
      await click(wrapper.findAll('[data-testid="chore-actions"]')[0]);
      await click(inBody('[data-testid="delete-chore"]'));
      await click(inBody('[data-testid="confirm-chore-delete"]'));
      expect(document.activeElement.getAttribute("aria-label")).toContain(
        "Bravo",
      );
    });

    it("opens an empty chore dialog from Add chore in a room without chores", async () => {
      mockApi({ chores: [] });
      const wrapper = await mountView("a");
      await flushPromises();

      expect(wrapper.text()).toContain(en.rooms.noChores);
      await click(wrapper.get('[data-testid="add-chore"]'));

      expect(input("title").element.value).toBe("");
      expect(input("days").element.value).toBe("7");
      expect(input("minutes").element.value).toBe("15");
      const select = wrapper
        .findComponent(ChoreFormDialog)
        .findComponent(VSelect);
      expect(select.props("modelValue")).toBeNull();
      expect(
        inBody(
          '[data-testid="chore-assignee"] .v-select__selection-text',
        ).text(),
      ).toBe(en.rooms.chore.form.pool);
      expect(select.props("items").map((item) => item.value)).toEqual([
        null,
        "u1",
      ]);
    });

    it("adds a chore: one POST with the nine fields, the row and the room's count without a reload", async () => {
      mockApi({ rooms: [{ ...ROOM, choreCount: 1 }] });
      post.mockResolvedValue({
        ...CHORE,
        id: "c9",
        title: "Wipe the hob",
        lastDoneAt: null,
        due: "today",
      });
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Wipe the hob");
      expect(sectionOpen()).toBe(false);
      await click(field("more"));
      expect(sectionOpen()).toBe(true);
      expect(selected("effort-2")).toBe(true);
      expect(selected("importance-2")).toBe(true);
      // Each toggle shows its field name, which also names it (F2).
      for (const name of ["effort", "importance"]) {
        const label = field(`${name}-label`);
        expect(label.text()).toBe(en.rooms.chore.form[name]);
        expect(
          field(`${name}-2`).element.parentElement.getAttribute(
            "aria-labelledby",
          ),
        ).toBe(label.attributes("id"));
      }
      expect(selectionText("notify")).toBe(en.rooms.chore.form.notify.digest);
      expect(selectionText("appliance")).toBe(en.rooms.chore.form.noAppliance);
      expect(
        applianceSelect(wrapper)
          .props("items")
          .map((item) => item.title),
      ).toEqual([en.rooms.chore.form.noAppliance, "Fridge", "Old oven"]);
      await save();

      expect(post).toHaveBeenCalledExactlyOnceWith("/households/h1/chores", {
        title: "Wipe the hob",
        roomId: "a",
        recurrence: { type: "elastic", everyDays: 7 },
        minutes: 15,
        assignee: null,
        effort: 2,
        importance: 2,
        notify: "digest",
        applianceType: null,
      });
      expect(choreDialogOpen(wrapper)).toBe(false);
      const row = wrapper.findAll("li").at(1);
      expect(row.text()).toContain("Wipe the hob");
      expect(row.get('[data-testid="due-badge"]').text()).toBe("Today");
      expect(useRoomsStore().roomById("a").choreCount).toBe(2);
      expect(get).toHaveBeenCalledTimes(3); // the first load only
    });

    it("shows the title message and sends nothing for an empty title", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await save();

      expect(field("title").text()).toContain(en.rooms.chore.form.error.title);
      expect(post).not.toHaveBeenCalled();
      expect(choreDialogOpen(wrapper)).toBe(true);
    });

    it("edits a chore: the dialog is prefilled, only the changed minutes are sent, and no change sends nothing", async () => {
      mockApi();
      patch.mockResolvedValue({ ...CHORE, minutes: 20, due: "today" });
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      expect(input("title").element.value).toBe("Defrost it all");
      expect(input("days").element.value).toBe("7");
      expect(input("minutes").element.value).toBe("15");
      await input("minutes").setValue("20");
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { minutes: 20 },
      );
      expect(wrapper.get("li").text()).toContain("20 min");
      expect(wrapper.get('[data-testid="due-badge"]').text()).toBe("Today");

      await openMenu(wrapper, "edit");
      await save();

      expect(patch).toHaveBeenCalledOnce();
      expect(choreDialogOpen(wrapper)).toBe(false);
    });

    it("keeps a fixed rule the form cannot edit read-only and sends only the changed title", async () => {
      const fixed = {
        ...CHORE,
        recurrence: { type: "fixed", rule: "FREQ=MONTHLY;BYDAY=FR,1FR" },
      };
      mockApi({ chores: [fixed] });
      patch.mockResolvedValue({ ...fixed, title: "Mop" });
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      expect(field("fixed").text()).toContain(en.rooms.chore.fixed);
      expect(
        document.body.querySelector('[data-testid="chore-repeat-elastic"]'),
      ).toBeNull();
      await input("title").setValue("Mop");
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { title: "Mop" },
      );
    });

    it("adds a chore on fixed weekdays: no request without a weekday, then one POST with the rule", async () => {
      fixToday(); // 2026-12-07, a Monday
      mockApi();
      post.mockResolvedValue({ ...CHORE, id: "c9", title: "Water plants" });
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Water plants");
      await click(field("repeat-fixed"));
      expect(selected("weekday-MO")).toBe(true);
      await click(field("weekday-MO"));
      await save();

      expect(post).not.toHaveBeenCalled();
      expect(field("fixed-error").text()).toBe(
        en.rooms.chore.form.error.weekdays,
      );

      await click(field("weekday-TH"));
      await click(field("weekday-MO"));
      await fixedSelect(wrapper).setValue(2);
      await save();

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores",
        expect.objectContaining({
          recurrence: {
            type: "fixed",
            rule: "FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH",
          },
        }),
      );
      expect(choreDialogOpen(wrapper)).toBe(false);
    });

    it("shows the skipped-months hint for day 30 of the month, not for day 15", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await click(field("repeat-fixed"));
      await click(field("fixed-monthly"));
      await fixedSelect(wrapper).setValue(30);
      await flushPromises();
      expect(field("month-day").text()).toContain(
        "Months without day 30 are skipped.",
      );

      await fixedSelect(wrapper).setValue(15);
      await flushPromises();
      expect(field("month-day").text()).not.toContain("are skipped");
    });

    it("adds a chore on the nth weekday every 3 months, starting from today's week and weekday", async () => {
      fixToday(); // 2026-12-07, the first Monday
      mockApi();
      post.mockResolvedValue({ ...CHORE, id: "c9", title: "Descale" });
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Descale");
      await click(field("repeat-fixed"));
      await click(field("fixed-monthly"));
      await click(field("monthly-weekday"));
      expect(
        document.body.querySelector('[data-testid="chore-month-day"]'),
      ).toBeNull();
      expect(selectById(wrapper, "ordinal").props("modelValue")).toBe(1);
      expect(selectById(wrapper, "month-weekday").props("modelValue")).toBe(
        "MO",
      );
      await selectById(wrapper, "ordinal").setValue(2);
      await selectById(wrapper, "month-weekday").setValue("TU");
      await selectById(wrapper, "month-interval").setValue(3);
      await save();

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores",
        expect.objectContaining({
          recurrence: {
            type: "fixed",
            rule: "FREQ=MONTHLY;INTERVAL=3;BYDAY=2TU",
          },
        }),
      );
      expect(choreDialogOpen(wrapper)).toBe(false);
    });

    it("shows the fixed-days message under the monthly fields when the POST answers 400 for recurrence", async () => {
      mockApi();
      post.mockRejectedValue(
        new ApiError(400, "invalid", { recurrence: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Descale");
      await click(field("repeat-fixed"));
      await click(field("fixed-monthly"));
      await click(field("monthly-weekday"));
      await save();

      expect(post).toHaveBeenCalledOnce();
      expect(field("fixed-error").text()).toBe(
        en.rooms.chore.form.error.fixedRule,
      );
      expect(choreDialogOpen(wrapper)).toBe(true);
    });

    it("edits an nth-weekday chore: its rule is shown, and only the changed title is sent", async () => {
      const monthly = {
        ...CHORE,
        recurrence: {
          type: "fixed",
          rule: "FREQ=MONTHLY;BYDAY=2TU;INTERVAL=3",
        },
      };
      mockApi({ chores: [monthly] });
      patch.mockResolvedValue({ ...monthly, title: "Mop" });
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      expect(selected("fixed-monthly")).toBe(true);
      expect(selected("monthly-weekday")).toBe(true);
      expect(selectById(wrapper, "ordinal").props("modelValue")).toBe(2);
      expect(selectById(wrapper, "month-weekday").props("modelValue")).toBe(
        "TU",
      );
      expect(selectById(wrapper, "month-interval").props("modelValue")).toBe(3);
      await input("title").setValue("Mop");
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { title: "Mop" },
      );
    });

    it("adds a yearly chore from today's month and day, every 2 years on 15 March", async () => {
      fixToday(); // 2026-12-07
      mockApi();
      post.mockResolvedValue({ ...CHORE, id: "c9", title: "Gutters" });
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Gutters");
      await click(field("repeat-fixed"));
      await click(field("fixed-yearly"));
      for (const hidden of ["week-interval", "weekday-MO"]) {
        expect(
          document.body.querySelector(`[data-testid="chore-${hidden}"]`),
        ).toBeNull();
      }
      expect(selectById(wrapper, "year-month").props("modelValue")).toBe(12);
      expect(selectById(wrapper, "year-day").props("modelValue")).toBe(7);
      expect(selectById(wrapper, "year-interval").props("modelValue")).toBe(1);
      await selectById(wrapper, "year-month").setValue(3);
      await selectById(wrapper, "year-day").setValue(15);
      await selectById(wrapper, "year-interval").setValue(2);
      await save();

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores",
        expect.objectContaining({
          recurrence: {
            type: "fixed",
            rule: "FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=15",
          },
        }),
      );
      expect(choreDialogOpen(wrapper)).toBe(false);
    });

    it("offers only the picked month's days and moves 31 January to 28 February", async () => {
      fixToday();
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await click(field("repeat-fixed"));
      await click(field("fixed-yearly"));
      const day = () => selectById(wrapper, "year-day");
      await selectById(wrapper, "year-month").setValue(4);
      expect(day().props("items")).toHaveLength(30);
      await selectById(wrapper, "year-month").setValue(1);
      await day().setValue(31);
      await selectById(wrapper, "year-month").setValue(2);
      await flushPromises();
      expect(day().props("modelValue")).toBe(28);
      expect(day().props("items")).toHaveLength(28);
    });

    it("edits a yearly chore: its rule is shown, and only the changed title is sent", async () => {
      const yearly = {
        ...CHORE,
        recurrence: {
          type: "fixed",
          rule: "FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15",
        },
      };
      mockApi({ chores: [yearly] });
      patch.mockResolvedValue({ ...yearly, title: "Gutters" });
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      expect(selected("fixed-yearly")).toBe(true);
      expect(selectById(wrapper, "year-month").props("modelValue")).toBe(3);
      expect(selectById(wrapper, "year-day").props("modelValue")).toBe(15);
      expect(selectById(wrapper, "year-interval").props("modelValue")).toBe(1);
      await input("title").setValue("Gutters");
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { title: "Gutters" },
      );
    });

    it("shows the fixed-days message under the yearly fields when the POST answers 400 for recurrence", async () => {
      mockApi();
      post.mockRejectedValue(
        new ApiError(400, "invalid", { recurrence: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Gutters");
      await click(field("repeat-fixed"));
      await click(field("fixed-yearly"));
      await save();

      expect(post).toHaveBeenCalledOnce();
      expect(field("fixed-error").text()).toBe(
        en.rooms.chore.form.error.fixedRule,
      );
      expect(choreDialogOpen(wrapper)).toBe(true);
    });

    it("edits a weekly chore: its days are shown, and a 400 for recurrence shows the fixed-days message, not the general one", async () => {
      const weekly = {
        ...CHORE,
        recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
      };
      mockApi({ chores: [weekly] });
      patch.mockRejectedValue(
        new ApiError(400, "invalid", { recurrence: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      expect(selected("repeat-fixed")).toBe(true);
      expect(selected("weekday-MO")).toBe(true);
      expect(selected("weekday-FR")).toBe(false);
      expect(fixedSelect(wrapper).props("modelValue")).toBe(1);
      await click(field("weekday-FR"));
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO,FR" } },
      );
      expect(field("fixed-error").text()).toBe(
        en.rooms.chore.form.error.fixedRule,
      );
      expect(document.body.textContent).not.toContain(
        en.rooms.chore.form.error.save,
      );
      expect(document.body.textContent).not.toContain("developer text");
    });

    it("keeps the dialog open with the general message and changes nothing when the POST answers 409", async () => {
      mockApi({ rooms: [{ ...ROOM, choreCount: 1 }] });
      post.mockRejectedValue(new ApiError(409, "too many chores"));
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Wipe the hob");
      await save();

      expect(document.body.textContent).toContain(
        en.rooms.chore.form.error.save,
      );
      expect(choreDialogOpen(wrapper)).toBe(true);
      expect(useChoresStore().chores).toEqual([CHORE]);
      expect(useRoomsStore().roomById("a").choreCount).toBe(1);
    });

    it("says why a chore could not be saved: a 500 shows the server reason in the dialog", async () => {
      mockApi();
      post.mockRejectedValue(new ApiError(500, "internal secret detail"));
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Wipe the hob");
      await save();

      expect(document.body.textContent).toContain(
        `${en.rooms.chore.form.error.save} ${enErrors.errors.server}`,
      );
      expect(document.body.textContent).not.toContain("internal secret detail");
    });

    it("shows the translated minutes message when the PATCH answers 400 for minutes", async () => {
      mockApi();
      patch.mockRejectedValue(
        new ApiError(400, "invalid", { minutes: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      await input("minutes").setValue("30");
      await save();

      expect(field("minutes").text()).toContain(
        en.rooms.chore.form.error.minutes,
      );
      expect(document.body.textContent).not.toContain("developer text");
      expect(useChoresStore().chores).toEqual([CHORE]);
    });

    it("edits the more options: stored values shown, only a changed importance sent, a picked day reschedules", async () => {
      fixToday();
      const heavy = {
        ...CHORE,
        effort: 3,
        importance: 1,
        notify: "push",
        appliance: { type: "oven", name: "Old oven" },
        nextDueAt: "2026-12-01T10:00:00.000Z",
      };
      mockApi({ chores: [heavy] });
      patch.mockResolvedValueOnce({ ...heavy, importance: 3 });
      patch.mockResolvedValueOnce({
        ...heavy,
        importance: 3,
        nextDueAt: "2027-01-09T22:00:00.000Z",
        due: "upcoming",
      });
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      await click(field("more"));
      expect(selected("effort-3")).toBe(true);
      expect(selected("importance-1")).toBe(true);
      expect(selectionText("notify")).toBe(en.rooms.chore.form.notify.push);
      expect(selectionText("appliance")).toBe("Old oven");
      expect(input("due").element.value).toBe("");
      expect(field("due").text()).toContain(
        "Empty keeps the next due day: Dec 1, 2026.",
      );
      await click(field("importance-3"));
      await save();

      expect(patch).toHaveBeenLastCalledWith("/households/h1/chores/c1", {
        importance: 3,
      });
      expect(wrapper.get('[data-testid="due-badge"]').text()).toBe("Overdue");

      await openMenu(wrapper, "edit");
      expect(sectionOpen()).toBe(false);
      await click(field("more"));
      await input("due").setValue("2027-01-10");
      await save();

      expect(patch).toHaveBeenLastCalledWith("/households/h1/chores/c1", {
        dueOn: "2027-01-10",
      });
      expect(wrapper.get('[data-testid="due-badge"]').text()).toBe("Upcoming");
    });

    it("adds a chore linked to the oven with a due day, and the oven's delete counts it", async () => {
      fixToday();
      mockApi({ chores: [] });
      post.mockResolvedValue({
        ...CHORE,
        id: "c9",
        title: "Clean the oven",
        appliance: { type: "oven", name: "Old oven" },
        due: "upcoming",
      });
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Clean the oven");
      await click(field("more"));
      await applianceSelect(wrapper).setValue("oven");
      await input("due").setValue("2027-01-10");
      await save();

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores",
        expect.objectContaining({
          applianceType: "oven",
          dueOn: "2027-01-10",
        }),
      );
      expect(choreDialogOpen(wrapper)).toBe(false);
      await click(wrapper.get('[data-testid="appliance-oven"]'));
      await click(inBody('[data-testid="delete-appliance"]'));
      expect(inBody('[data-testid="confirm-appliance-delete"]').text()).toBe(
        "Delete appliance and 1 chore",
      );
    });

    it("shows the due day message in the open section and sends nothing for a past day", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await click(wrapper.get('[data-testid="add-chore"]'));
      await input("title").setValue("Wipe the hob");
      await click(field("more"));
      await input("due").setValue("2020-01-01");
      await click(field("more")); // collapsed again: the error must open it
      await save();

      expect(sectionOpen()).toBe(true);
      expect(field("due").text()).toContain(en.rooms.chore.form.error.dueOn);
      expect(post).not.toHaveBeenCalled();
    });

    it("checks the days field on blur without touching the other fields", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));

      await input("title").trigger("blur");
      await click(field("repeat-elastic"));
      await input("days").setValue("0");
      await input("days").trigger("blur");
      await flushPromises();
      expect(field("days").text()).toContain(
        en.rooms.chore.form.error.everyDays,
      );
      expect(field("title").text()).toContain(en.rooms.chore.form.error.title);

      await input("days").setValue("3");
      await input("days").trigger("blur");
      await flushPromises();
      expect(field("days").text()).not.toContain(
        en.rooms.chore.form.error.everyDays,
      );
      expect(field("title").text()).toContain(en.rooms.chore.form.error.title);
      expect(post).not.toHaveBeenCalled();
    });

    it("checks the first due day on blur only: an empty day is valid and typing does not check", async () => {
      fixToday();
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));
      await click(field("more"));

      await input("due").setValue("2020-01-01");
      expect(field("due").text()).not.toContain(
        en.rooms.chore.form.error.dueOn,
      );
      await input("due").trigger("blur");
      await flushPromises();
      expect(field("due").text()).toContain(en.rooms.chore.form.error.dueOn);

      await input("due").setValue("");
      expect(field("due").text()).toContain(en.rooms.chore.form.error.dueOn);
      await input("due").trigger("blur");
      await flushPromises();
      expect(field("due").text()).not.toContain(
        en.rooms.chore.form.error.dueOn,
      );
    });

    it("shows no days error on blur when the chore does not repeat after N days", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="add-chore"]'));

      await click(field("repeat-once"));
      await input("title").trigger("blur");
      await input("minutes").trigger("blur");
      await flushPromises();

      expect(document.body.textContent).not.toContain(
        en.rooms.chore.form.error.everyDays,
      );
    });

    it("opens the section with the translated due day message when the PATCH of a fixed chore answers 400 for dueOn", async () => {
      fixToday();
      const fixed = {
        ...CHORE,
        recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
      };
      mockApi({ chores: [fixed] });
      patch.mockRejectedValue(
        new ApiError(400, "invalid", { dueOn: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await openMenu(wrapper, "edit");
      await click(field("more"));
      await input("due").setValue("2027-01-10");
      await click(field("more"));
      await save();

      expect(patch).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/chores/c1",
        { dueOn: "2027-01-10" },
      );
      expect(sectionOpen()).toBe(true);
      expect(field("due").text()).toContain(en.rooms.chore.form.error.dueOn);
      expect(document.body.textContent).not.toContain("developer text");
    });

    it("opens a menu labelled with the chore's title, with Edit and Delete", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      const actions = wrapper.get('[data-testid="chore-actions"]');
      expect(actions.attributes("aria-label")).toBe(
        "Actions for Defrost it all",
      );
      await click(actions);

      expect(inBody('[data-testid="edit-chore"]').text()).toBe(
        en.rooms.chore.edit,
      );
      expect(inBody('[data-testid="delete-chore"]').text()).toBe(
        en.rooms.actions.delete,
      );
    });

    it("History in a chore's menu opens the History page filtered by that chore (R6)", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();
      const router = wrapper.vm.$router;
      const push = vi.spyOn(router, "push");

      await click(wrapper.get('[data-testid="chore-actions"]'));
      await click(inBody('[data-testid="chore-history"]'));
      await push.mock.results.at(-1)?.value;

      expect(router.currentRoute.value.name).toBe("history");
      expect(router.currentRoute.value.query).toEqual({ choreId: "c1" });
    });

    describe("delete", () => {
      const others = [
        { ...CHORE, id: "c2", title: "Wipe the hob" },
        { ...CHORE, id: "c3", title: "Mop the floor" },
      ];

      async function mountWithThree() {
        mockApi({
          rooms: [{ ...ROOM, choreCount: 3 }],
          // Due dates in the API order: the default sort shows them as listed, not by title.
          chores: [CHORE, ...others].map((chore, i) => ({
            ...chore,
            nextDueAt: `2026-12-0${i + 1}T00:00:00.000Z`,
          })),
        });
        const wrapper = await mountView("a");
        await flushPromises();
        return wrapper;
      }

      // Cancel and a failed delete leave the focus to the ⋮ menu: no deleted event (R6).
      const deleted = (wrapper) =>
        wrapper.findComponent(ChoreDeleteDialog).emitted("deleted");

      async function confirmDelete(wrapper) {
        await openMenu(wrapper, "delete");
        await click(inBody('[data-testid="confirm-chore-delete"]'));
      }

      it("deletes a chore after confirming: one DELETE, the row and the room's count without a reload", async () => {
        del.mockResolvedValue(null);
        const wrapper = await mountWithThree();

        await openMenu(wrapper, "delete");
        expect(document.body.textContent).toContain("Delete Defrost it all?");
        expect(inBody('[data-testid="chore-delete-message"]').text()).toBe(
          en.rooms.chore.delete.message,
        );
        // The focus on Cancel is checked by hand: the dialog's after-enter does not fire in jsdom.
        const cancel = wrapper
          .findComponent(ChoreDeleteDialog)
          .findAllComponents({ name: "VBtn" })
          .find((button) => button.text() === en.rooms.delete.cancel);
        await click(cancel);
        expect(deleteDialogOpen(wrapper)).toBe(false);
        expect(del).not.toHaveBeenCalled();
        expect(deleted(wrapper)).toBeUndefined();

        await confirmDelete(wrapper);

        expect(del).toHaveBeenCalledExactlyOnceWith("/households/h1/chores/c1");
        expect(deleteDialogOpen(wrapper)).toBe(false);
        expect(wrapper.findAll("li")).toHaveLength(2);
        expect(wrapper.text()).not.toContain("Defrost it all");
        expect(useRoomsStore().roomById("a").choreCount).toBe(2);
        // The first load's three requests (rooms, chores, household): no reload after the delete.
        expect(get).toHaveBeenCalledTimes(3);
      });

      // The focus moves to the next row's ⋮, else the previous one, else Add chore (R5).
      const menuButtons = (wrapper) =>
        wrapper.findAll('[data-testid="chore-actions"]');

      async function deleteRow(wrapper, n) {
        await click(menuButtons(wrapper)[n]);
        await click(inBody('[data-testid="delete-chore"]'));
        await click(inBody('[data-testid="confirm-chore-delete"]'));
      }

      it("moves the focus to the next row's menu after a delete, or to the previous one after the last", async () => {
        del.mockResolvedValue(null);
        const wrapper = await mountWithThree();

        await deleteRow(wrapper, 1);
        expect(menuButtons(wrapper)).toHaveLength(2);
        expect(document.activeElement).toBe(menuButtons(wrapper)[1].element);
        expect(menuButtons(wrapper)[1].attributes("aria-label")).toContain(
          "Mop the floor",
        );

        await deleteRow(wrapper, 1);
        expect(menuButtons(wrapper)).toHaveLength(1);
        expect(document.activeElement).toBe(menuButtons(wrapper)[0].element);
      });

      it("moves the focus to Add chore after the only chore is deleted", async () => {
        del.mockResolvedValue(null);
        mockApi();
        const wrapper = await mountView("a");
        await flushPromises();

        await deleteRow(wrapper, 0);

        expect(menuButtons(wrapper)).toHaveLength(0);
        expect(document.activeElement).toBe(
          wrapper.get('[data-testid="add-chore"]').element,
        );
      });

      it("returns the focus to the opening row's menu after Cancel and after Escape", async () => {
        const wrapper = await mountWithThree();
        const openSecond = async () => {
          await click(menuButtons(wrapper)[1]);
          await click(inBody('[data-testid="delete-chore"]'));
          expect(deleteDialogOpen(wrapper)).toBe(true);
        };

        await openSecond();
        const cancel = wrapper
          .findComponent(ChoreDeleteDialog)
          .findAllComponents({ name: "VBtn" })
          .find((button) => button.text() === en.rooms.delete.cancel);
        await click(cancel);
        expect(deleteDialogOpen(wrapper)).toBe(false);
        expect(document.activeElement).toBe(menuButtons(wrapper)[1].element);

        document.activeElement.blur();
        expect(document.activeElement).toBe(document.body);
        await openSecond();
        // VOverlay listens on window while it is active.
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        await flushPromises();
        expect(deleteDialogOpen(wrapper)).toBe(false);
        expect(document.activeElement).toBe(menuButtons(wrapper)[1].element);
        expect(del).not.toHaveBeenCalled();
      });

      it("treats a 404 as deleted: the dialog closes, the row goes and the count drops", async () => {
        del.mockRejectedValue(new ApiError(404, "chore not found"));
        const wrapper = await mountWithThree();

        await confirmDelete(wrapper);

        expect(deleteDialogOpen(wrapper)).toBe(false);
        expect(wrapper.findAll("li")).toHaveLength(2);
        expect(useRoomsStore().roomById("a").choreCount).toBe(2);
        expect(document.body.textContent).not.toContain(
          en.rooms.chore.delete.error,
        );
      });

      it("keeps the dialog open with the error and changes nothing when the DELETE answers 500", async () => {
        del.mockRejectedValue(new ApiError(500, "boom"));
        const wrapper = await mountWithThree();

        await confirmDelete(wrapper);

        expect(deleteDialogOpen(wrapper)).toBe(true);
        expect(document.body.textContent).toContain(
          en.rooms.chore.delete.error,
        );
        expect(wrapper.findAll("li")).toHaveLength(3);
        expect(deleted(wrapper)).toBeUndefined();
        expect(useChoresStore().chores).toHaveLength(3);
        expect(useRoomsStore().roomById("a").choreCount).toBe(3);
      });
    });
  });

  describe("appliances", () => {
    const FRIDGE_CHORE = {
      ...CHORE,
      id: "c2",
      title: "Clean the fridge",
      appliance: { type: "fridge", name: "" },
    };

    async function openRename(wrapper) {
      await wrapper.get('[data-testid="appliance-fridge"]').trigger("click");
      await flushPromises();
      await inBody('[data-testid="rename-appliance"]').trigger("click");
      await flushPromises();
    }

    async function saveName(name) {
      await inBody('[data-testid="appliance-name"] input').setValue(name);
      await inBody('[data-testid="appliance-save"]').trigger("click");
      await flushPromises();
    }

    async function openAdd(wrapper, type) {
      await wrapper.get('[data-testid="add-appliance"]').trigger("click");
      await flushPromises();
      await wrapper
        .findComponent(ApplianceFormDialog)
        .findComponent(VSelect)
        .setValue(type);
      await flushPromises();
    }

    async function openDelete(wrapper) {
      await wrapper.get('[data-testid="appliance-fridge"]').trigger("click");
      await flushPromises();
      await inBody('[data-testid="delete-appliance"]').trigger("click");
      await flushPromises();
    }

    const deleteDialogOpen = (wrapper) =>
      wrapper.findComponent(ApplianceDeleteDialog).props("modelValue");

    it("checks the appliance name when the field loses focus", async () => {
      mockApi({
        rooms: [{ ...ROOM, appliances: [{ type: "fridge", name: "" }] }],
      });
      const wrapper = await mountView("a");
      await flushPromises();
      await openRename(wrapper);

      const input = inBody('[data-testid="appliance-name"] input');
      await input.setValue("x".repeat(61));
      await input.trigger("blur");
      await flushPromises();

      expect(inBody('[data-testid="appliance-name"]').text()).toContain(
        en.rooms.form.error.name,
      );
      expect(patch).not.toHaveBeenCalled();
    });

    it("opens a menu with Rename and Delete from an appliance chip", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await wrapper.get('[data-testid="appliance-fridge"]').trigger("click");
      await flushPromises();

      expect(inBody('[data-testid="rename-appliance"]').text()).toBe(
        en.rooms.actions.rename,
      );
      expect(inBody('[data-testid="delete-appliance"]').text()).toBe(
        en.rooms.actions.delete,
      );
    });

    it('cuts a long appliance name with "…", keeps it whole in the title and still opens the menu', async () => {
      const name = "B".repeat(60);
      mockApi({
        rooms: [{ ...ROOM, appliances: [{ type: "oven", name }] }],
        chores: [],
      });
      const wrapper = await mountView("a");
      await flushPromises();

      const chip = wrapper.get('[data-testid="appliance-oven"]');
      expect(chip.attributes("title")).toBe(name);
      expect(chip.get("span.text-truncate").text()).toBe(name);

      await chip.trigger("click");
      await flushPromises();
      expect(inBody('[data-testid="rename-appliance"]').exists()).toBe(true);
      expect(inBody('[data-testid="delete-appliance"]').exists()).toBe(true);
    });

    it("deletes an appliance with its 2 chores after confirming: the chip and chores go, the type is offered again", async () => {
      const secondChore = {
        ...FRIDGE_CHORE,
        id: "c4",
        title: "Defrost the fridge",
      };
      mockApi({ chores: [CHORE, FRIDGE_CHORE, secondChore] });
      del.mockResolvedValue(null);
      const wrapper = await mountView("a");
      await flushPromises();

      await openDelete(wrapper);
      expect(document.body.textContent).toContain("Delete Fridge?");
      const confirm = inBody('[data-testid="confirm-appliance-delete"]');
      expect(confirm.text()).toBe("Delete appliance and 2 chores");
      // The focus on Cancel is checked by hand: the dialog's after-enter does not fire in jsdom.
      await confirm.trigger("click");
      await flushPromises();

      expect(del).toHaveBeenCalledWith(
        "/households/h1/rooms/a/appliances/fridge?cascade=true",
      );
      expect(deleteDialogOpen(wrapper)).toBe(false);
      expect(wrapper.find('[data-testid="appliance-fridge"]').exists()).toBe(
        false,
      );
      expect(wrapper.text()).not.toContain("Clean the fridge");
      expect(wrapper.text()).not.toContain("Defrost the fridge");
      expect(
        wrapper.findComponent(ApplianceFormDialog).props("types"),
      ).toContain("fridge");
    });

    it("keeps the appliance delete dialog open with the new count when the API answers 409", async () => {
      let choreLoads = 0;
      get.mockImplementation(async (path) => {
        if (path === "/households/h1/rooms") {
          return [ROOM];
        }
        if (path === "/households/h1/chores") {
          choreLoads += 1;
          return choreLoads === 1 ? [CHORE] : [CHORE, FRIDGE_CHORE]; // added elsewhere meanwhile
        }
        return { timezone: "Europe/Bucharest" };
      });
      del.mockRejectedValue(new ApiError(409, "appliance has chores"));
      const wrapper = await mountView("a");
      await flushPromises();

      await openDelete(wrapper);
      await inBody('[data-testid="confirm-appliance-delete"]').trigger("click");
      await flushPromises();

      expect(del).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/rooms/a/appliances/fridge",
      );
      expect(deleteDialogOpen(wrapper)).toBe(true);
      expect(inBody('[data-testid="confirm-appliance-delete"]').text()).toBe(
        "Delete appliance and 1 chore",
      );
      expect(wrapper.find('[data-testid="appliance-fridge"]').exists()).toBe(
        true,
      );
    });

    it("shows the delete error in the dialog and changes nothing when the API answers 404", async () => {
      mockApi({ chores: [CHORE, FRIDGE_CHORE] });
      del.mockRejectedValue(new ApiError(404, "not found"));
      const wrapper = await mountView("a");
      await flushPromises();

      await openDelete(wrapper);
      await inBody('[data-testid="confirm-appliance-delete"]').trigger("click");
      await flushPromises();

      expect(document.body.textContent).toContain(
        en.rooms.appliances.delete.error,
      );
      expect(deleteDialogOpen(wrapper)).toBe(true);
      expect(useRoomsStore().roomById("a")).toEqual(ROOM);
      expect(useChoresStore().chores).toEqual([CHORE, FRIDGE_CHORE]);
    });

    it("shows no-appliances and an enabled Add appliance in a room without appliances", async () => {
      mockApi({ rooms: [{ ...ROOM, appliances: [] }] });
      const wrapper = await mountView("a");
      await flushPromises();

      expect(wrapper.text()).toContain(en.rooms.noAppliances);
      const add = wrapper.get('[data-testid="add-appliance"]');
      expect(add.text()).toBe(en.rooms.appliances.add);
      expect(add.attributes("disabled")).toBeUndefined();
    });

    it("adds an appliance of a free type and shows it with its reloaded chores", async () => {
      const added = {
        ...ROOM,
        appliances: [
          ...ROOM.appliances,
          { type: "dishwasher", name: "Dishwasher" },
        ],
      };
      let roomLoads = 0;
      let choreLoads = 0;
      get.mockImplementation(async (path) => {
        if (path === "/households/h1/rooms") {
          roomLoads += 1;
          return [ROOM];
        }
        if (path === "/households/h1/chores") {
          choreLoads += 1;
          return choreLoads === 1
            ? [CHORE]
            : [CHORE, { ...CHORE, id: "c3", title: "Descale the dishwasher" }];
        }
        return { timezone: "Europe/Bucharest" };
      });
      post.mockResolvedValue(added);
      const wrapper = await mountView("a");
      await flushPromises();

      await wrapper.get('[data-testid="add-appliance"]').trigger("click");
      await flushPromises();
      const offered = wrapper
        .findComponent(ApplianceFormDialog)
        .findComponent(VSelect)
        .props("items")
        .map((item) => item.value);
      expect(offered).toHaveLength(13);
      expect(offered).not.toContain("fridge");
      expect(offered).not.toContain("oven");
      await wrapper
        .findComponent(ApplianceFormDialog)
        .findComponent(VSelect)
        .setValue("dishwasher");
      await flushPromises();
      expect(inBody('[data-testid="appliance-name"] input').element.value).toBe(
        "Dishwasher",
      );
      await saveName("  Dishwasher  ");

      expect(post).toHaveBeenCalledWith("/households/h1/rooms/a/appliances", {
        type: "dishwasher",
        name: "Dishwasher",
        locale: "en",
      });
      expect(roomLoads).toBe(1);
      expect(wrapper.get('[data-testid="appliance-dishwasher"]').text()).toBe(
        "Dishwasher",
      );
      expect(wrapper.text()).toContain("Descale the dishwasher");
      expect(
        wrapper.findComponent(ApplianceFormDialog).props("modelValue"),
      ).toBe(false);
    });

    it("keeps the picked type's translated name while the chores reload after an add", async () => {
      let releaseReload;
      let choreLoads = 0;
      get.mockImplementation(async (path) => {
        if (path === "/households/h1/rooms") {
          return [ROOM];
        }
        if (path === "/households/h1/chores") {
          choreLoads += 1;
          return choreLoads === 1
            ? [CHORE]
            : new Promise((resolve) => {
                releaseReload = () => resolve([CHORE]);
              });
        }
        return { timezone: "Europe/Bucharest" };
      });
      post.mockResolvedValue({
        ...ROOM,
        appliances: [...ROOM.appliances, { type: "dishwasher", name: "" }],
      });
      const wrapper = await mountView("a");
      await flushPromises();

      await openAdd(wrapper, "dishwasher");
      await inBody('[data-testid="appliance-save"]').trigger("click");
      await flushPromises();

      // The room already has the dishwasher, so it is no longer a free type.
      expect(releaseReload).toBeTypeOf("function");
      expect(
        inBody(
          '[data-testid="appliance-type"] .v-select__selection-text',
        ).text(),
      ).toBe("Dishwasher");
      releaseReload();
      await flushPromises();
    });

    it("disables Add appliance when the room has every catalog type", async () => {
      const appliances = Object.keys(catalog.catalog.appliances).map(
        (type) => ({ type, name: "" }),
      );
      mockApi({ rooms: [{ ...ROOM, appliances }] });
      const wrapper = await mountView("a");
      await flushPromises();

      expect(
        wrapper.get('[data-testid="add-appliance"]').attributes("disabled"),
      ).toBeDefined();
    });

    it("renames an appliance: the chip and its chores' appliance name change", async () => {
      mockApi({ chores: [CHORE, FRIDGE_CHORE] });
      patch.mockResolvedValue({
        ...ROOM,
        appliances: [
          { type: "fridge", name: "Frigider mic" },
          ROOM.appliances[1],
        ],
      });
      const wrapper = await mountView("a");
      await flushPromises();

      await openRename(wrapper);
      expect(inBody('[data-testid="appliance-name"] input').element.value).toBe(
        "Fridge",
      );
      await saveName("Frigider mic");

      expect(patch).toHaveBeenCalledWith(
        "/households/h1/rooms/a/appliances/fridge",
        { name: "Frigider mic" },
      );
      expect(wrapper.get('[data-testid="appliance-fridge"]').text()).toBe(
        "Frigider mic",
      );
      const fridgeChore = useChoresStore().chores.find(
        (chore) => chore.id === "c2",
      );
      expect(fridgeChore.appliance.name).toBe("Frigider mic");
    });

    it("rejects a name of spaces without a request", async () => {
      mockApi();
      const wrapper = await mountView("a");
      await flushPromises();

      await openRename(wrapper);
      await saveName("   ");

      expect(inBody('[data-testid="appliance-name"]').text()).toContain(
        en.rooms.form.error.name,
      );
      expect(patch).not.toHaveBeenCalled();
    });

    it("shows the translated name message when the API rejects the appliance name", async () => {
      mockApi();
      patch.mockRejectedValue(
        new ApiError(400, "name too long", { name: "developer text" }),
      );
      const wrapper = await mountView("a");
      await flushPromises();

      await openRename(wrapper);
      await saveName("Frigider mic");

      expect(inBody('[data-testid="appliance-name"]').text()).toContain(
        en.rooms.form.error.name,
      );
      expect(document.body.textContent).not.toContain("developer text");
    });

    it("shows the save error in the dialog and keeps the room when the API answers 409", async () => {
      mockApi();
      post.mockRejectedValue(new ApiError(409, "appliance exists"));
      const wrapper = await mountView("a");
      await flushPromises();

      await openAdd(wrapper, "dishwasher");
      await inBody('[data-testid="appliance-save"]').trigger("click");
      await flushPromises();

      expect(document.body.textContent).toContain(
        en.rooms.appliances.form.error,
      );
      expect(
        wrapper.findComponent(ApplianceFormDialog).props("modelValue"),
      ).toBe(true);
      expect(useRoomsStore().roomById("a")).toEqual(ROOM);
    });
  });

  it("follows the household's changes live: a renamed chore shows its new title, a room deleted elsewhere shows not found", async () => {
    mockApi();
    const wrapper = await mountView("a");
    await flushPromises();

    expect(watchHousehold).toHaveBeenCalledOnce();
    const listener = watchHousehold.mock.calls[0][0];
    expect(listener).toMatchObject({ householdId: "h1", rooms: true });
    listener.onReady();
    await flushPromises();
    expect(wrapper.get('[data-testid="live-chip"]').text()).toBe(
      enToday.today.live.on,
    );

    mockApi({ chores: [{ ...CHORE, title: "Defrost the freezer" }] });
    await listener.onChange();
    await flushPromises();
    expect(wrapper.text()).toContain("Defrost the freezer");
    expect(wrapper.text()).not.toContain("Defrost it all");

    mockApi({ rooms: [], chores: [] });
    await listener.onChange();
    await flushPromises();
    expect(wrapper.text()).toContain(en.rooms.notFound.message);
    expect(wrapper.find('[data-testid="live-chip"]').exists()).toBe(true);
  });
  describe("check off the room", () => {
    const CHORE2 = {
      ...CHORE,
      id: "c2",
      title: "Wipe the shelves",
      due: "today",
    };
    const choresPath = "/households/h1/chores";
    const completion = (id) => ({
      id: `${id}--2026-12-07`,
      chore: { id },
      room: { id: "a", name: "Cooking corner" },
      status: "done",
    });
    const ANSWER = {
      completions: [completion("c1"), completion("c2")],
      chores: [],
      skipped: [],
    };
    const choreGets = () =>
      get.mock.calls.filter(([path]) => path === choresPath).length;
    const click = async (target) => {
      await target.trigger("click");
      await flushPromises();
    };

    // After the first save the API answers with the chores no longer due.
    function mockDue() {
      let saved = false;
      mockApi();
      const base = get.getMockImplementation();
      get.mockImplementation(async (path) =>
        path === choresPath
          ? [CHORE, CHORE2].map((chore) =>
              saved ? { ...chore, due: null } : chore,
            )
          : base(path),
      );
      post.mockImplementation(async () => {
        saved = true;
        return ANSWER;
      });
    }

    it("shows the button on a loaded page only", async () => {
      mockApi();
      const wrapper = await mountView("a");
      expect(wrapper.find('[data-testid="room-checkoff"]').exists()).toBe(
        false,
      ); // loading
      await flushPromises();
      expect(wrapper.get('[data-testid="room-checkoff"]').text()).toBe(
        "Check off room",
      );

      get.mockRejectedValue(new ApiError(500, "boom"));
      const failed = await mountView("a");
      await flushPromises();
      expect(failed.find('[data-testid="room-checkoff"]').exists()).toBe(false);

      mockApi();
      const missing = await mountView("zzz");
      await flushPromises();
      expect(missing.find('[data-testid="room-checkoff"]').exists()).toBe(
        false,
      );
    });

    it("opens with this room fixed, saves it, names the counts and shows the chores no longer due", async () => {
      mockDue();
      const wrapper = await mountView("a");
      await flushPromises();
      expect(wrapper.findAll('[data-testid="due-badge"]')).toHaveLength(2);

      await click(wrapper.get('[data-testid="room-checkoff"]'));

      // The page stays rendered: no reload behind the dialog.
      expect(wrapper.find('[data-testid="room-checkoff"]').exists()).toBe(true);
      expect(choreGets()).toBe(1);
      expect(document.body.querySelector('[data-testid="room-select"]')).toBe(
        null,
      );
      const rows = [
        ...document.body.querySelectorAll('[data-testid="room-chore"]'),
      ];
      expect(rows).toHaveLength(2);
      for (const row of rows) {
        expect(row.querySelector('input[type="checkbox"]').checked).toBe(true);
      }

      await click(inBody('[data-testid="room-save"]'));

      expect(post).toHaveBeenCalledExactlyOnceWith(
        "/households/h1/rooms/a/completions",
        {
          chores: [
            { id: "c1", status: "done" },
            { id: "c2", status: "done" },
          ],
        },
      );
      expect(inBody('[data-testid="undo-snackbar"]').text()).toContain(
        "Cooking corner: 2 done, 0 skipped",
      );
      expect(choreGets()).toBe(2);
      expect(wrapper.findAll('[data-testid="due-badge"]')).toHaveLength(0);
    });

    it("undoes the room, fetches the chores again, and shows the page alert when the undo fails", async () => {
      mockDue();
      del.mockResolvedValue(null);
      const wrapper = await mountView("a");
      await flushPromises();
      await click(wrapper.get('[data-testid="room-checkoff"]'));
      await click(inBody('[data-testid="room-save"]'));

      await click(inBody('[data-testid="undo"]'));

      expect(del.mock.calls).toEqual([
        ["/households/h1/chores/c1/completions/c1--2026-12-07"],
        ["/households/h1/chores/c2/completions/c2--2026-12-07"],
      ]);
      expect(choreGets()).toBe(3);
      expect(wrapper.find('[data-testid="room-message"]').exists()).toBe(false);

      del.mockRejectedValue(new ApiError(500, "boom"));
      await click(wrapper.get('[data-testid="room-checkoff"]'));
      await click(inBody('[data-testid="room-save"]'));
      await click(inBody('[data-testid="undo"]'));

      expect(wrapper.get('[data-testid="room-message"]').text()).not.toBe("");
    });
  });
});
