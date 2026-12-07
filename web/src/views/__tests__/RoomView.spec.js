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
import RoomDeleteDialog from "@/components/RoomDeleteDialog.vue";
import catalog from "@/i18n/locales/catalog/en.json";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/rooms/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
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
    attachTo: document.body,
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
    expect(wrapper.get("h1").text()).toBe("Cooking corner");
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
      await wrapper.findComponent(VSelect).setValue(type);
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
        .findComponent(VSelect)
        .props("items")
        .map((item) => item.value);
      expect(offered).toHaveLength(13);
      expect(offered).not.toContain("fridge");
      expect(offered).not.toContain("oven");
      await wrapper.findComponent(VSelect).setValue("dishwasher");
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
});
