import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import OnboardingTickList from "../OnboardingTickList.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const ROOM_TYPES = [
  "kitchen",
  "pantry",
  "bathroom",
  "bathroom",
  "living-room",
  "bedroom",
  "bedroom",
  "kids-room",
  "office",
  "hallway",
  "balcony",
];
const HOUSE = {
  rooms: ROOM_TYPES.map((roomType) => ({
    roomType,
    chores: roomType === "kitchen" ? [{ id: "kitchen-mop-floor" }] : [],
    appliances: [],
  })),
};

async function mountList(locale = "en") {
  const wrapper = mount(OnboardingTickList, {
    props: { templateId: "house" },
    global: { plugins: [createAppI18n(locale), createAppVuetify()] },
  });
  await flushPromises();
  return wrapper;
}

const lastChange = (wrapper) => wrapper.emitted("change").at(-1)[0];

describe("OnboardingTickList", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  // T4
  it("loads the picked template and lists its rooms ticked, named in the language", async () => {
    get.mockResolvedValue(HOUSE);
    const en = await mountList("en");

    expect(get).toHaveBeenCalledWith("/catalog/templates/house");
    const tree = en.getComponent('[data-testid="tick-tree"]');
    expect(tree.props("selected")).toHaveLength(
      HOUSE.rooms.length + 1, // the rooms and the kitchen's chore
    );
    expect(en.text()).toContain("Kitchen");
    expect(en.text()).toContain("Bedroom 2");
    expect(en.text()).toContain("11 rooms, 1 chore");
    expect(lastChange(en)).toEqual({ exclude: null, rooms: 11 });

    const ro = await mountList("ro");
    expect(ro.text()).toContain("Bucătărie");
    expect(ro.text()).toContain("11 camere, 1 treabă");
  });

  // T5
  it("shows the error with its reason and Retry, which loads the tree", async () => {
    get.mockRejectedValueOnce(new ApiError(500, "boom"));
    const wrapper = await mountList();

    expect(wrapper.get('[role="alert"]').text()).toContain(
      "The whole home is created.",
    );
    expect(lastChange(wrapper)).toEqual({ exclude: null, rooms: null });

    get.mockResolvedValue(HOUSE);
    await wrapper.get("button.v-btn").trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-testid="tick-tree"]').exists()).toBe(true);
    expect(lastChange(wrapper).rooms).toBe(11);
  });

  // T6
  it("reports no rooms when every room is unticked", async () => {
    get.mockResolvedValue(HOUSE);
    const wrapper = await mountList();

    await wrapper
      .getComponent('[data-testid="tick-tree"]')
      .setValue([], "selected");
    await flushPromises();

    expect(lastChange(wrapper).rooms).toBe(0);
    expect(lastChange(wrapper).exclude.rooms).toHaveLength(11);
  });
});
