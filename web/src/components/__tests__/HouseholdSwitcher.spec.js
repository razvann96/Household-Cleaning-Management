import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get, patch } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/nav/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { usePlanStore } from "@/stores/plan.js";
import { useRoomsStore } from "@/stores/rooms.js";
import HouseholdSwitcher from "../HouseholdSwitcher.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
}));

const text = en.nav.household;
const HOUSEHOLDS = [
  { id: "a", name: "Flat", role: "owner" },
  { id: "b", name: "Cabin", role: "member" },
];

// The household store as the navigation leaves it: the profile loaded and the list read.
async function mountOn(routeName, households = HOUSEHOLDS) {
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "today", component: empty },
      { path: "/rooms", name: "rooms", component: empty },
    ],
  });
  router.push({ name: routeName });
  await router.isReady();
  const pinia = createPinia();
  const household = useHouseholdStore(pinia);
  household.householdIds = households.map(({ id }) => id);
  get.mockResolvedValue(households);
  await household.loadHouseholds();
  const wrapper = mount(HouseholdSwitcher, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, router, pinia, household };
}

const select = (wrapper) => wrapper.findComponent({ name: "VSelect" });

describe("HouseholdSwitcher", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  enableAutoUnmount(afterEach);

  it("is hidden with one household; with two it lists both with their roles and shows the current one (R7)", async () => {
    const single = await mountOn("today", HOUSEHOLDS.slice(0, 1));
    expect(
      single.wrapper.find('[data-testid="household-switcher"]').exists(),
    ).toBe(false);
    single.wrapper.unmount();

    expect(get).not.toHaveBeenCalled(); // one household: no request
    const { wrapper } = await mountOn("today");

    expect(get).toHaveBeenCalledWith("/households");
    expect(select(wrapper).props("items")).toEqual([
      { value: "a", title: `Flat · ${text.owner}` },
      { value: "b", title: `Cabin · ${text.member}` },
    ]);
    // No stored choice: the newest household is current (R4).
    expect(select(wrapper).props("modelValue")).toBe("b");
    expect(wrapper.text()).toContain(`Cabin · ${text.member}`);
    expect(wrapper.text()).toContain(text.label);
  });

  it("from Rooms, picking a household saves it, resets rooms and chores, and opens Today (R8)", async () => {
    const { wrapper, router, pinia, household } = await mountOn("rooms");
    const rooms = useRoomsStore(pinia);
    const chores = useChoresStore(pinia);
    rooms.rooms = [{ id: "kitchen" }];
    chores.chores = [{ id: "c1" }];
    patch.mockResolvedValue({
      householdIds: ["a", "b"],
      currentHouseholdId: "a",
    });

    select(wrapper).vm.$emit("update:modelValue", "a");
    await flushPromises();

    expect(patch).toHaveBeenCalledWith("/me", { currentHouseholdId: "a" });
    expect(household.currentId).toBe("a");
    expect(rooms.rooms).toEqual([]);
    expect(chores.chores).toEqual([]);
    // The navigation settles after more than one flush.
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe("today"),
    );
  });

  it("on Today, picking a household loads that household's plan again (R8)", async () => {
    const { wrapper, pinia } = await mountOn("today");
    const plan = usePlanStore(pinia);
    patch.mockResolvedValue({
      householdIds: ["a", "b"],
      currentHouseholdId: "a",
    });
    get.mockResolvedValue({ chores: [] });

    select(wrapper).vm.$emit("update:modelValue", "a");
    await flushPromises();

    expect(get).toHaveBeenCalledWith(
      expect.stringContaining("/households/a/plan"),
    );
    expect(plan.state).toBe("loaded");
  });

  it("keeps the current household and shows a translated error when the save fails (R9)", async () => {
    const { wrapper, router, household } = await mountOn("rooms");
    patch.mockRejectedValue(new ApiError(500, "boom"));

    select(wrapper).vm.$emit("update:modelValue", "a");
    await flushPromises();

    expect(household.currentId).toBe("b");
    expect(select(wrapper).props("modelValue")).toBe("b");
    expect(router.currentRoute.value.name).toBe("rooms");
    // The snackbar is teleported out of the wrapper, into the document body.
    const error = document.body.querySelector(
      '[data-testid="household-switch-error"]',
    );
    expect(error.textContent).toContain(text.switchError);
  });
});
