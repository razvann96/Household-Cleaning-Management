import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get, patch, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/invites/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useRoomsStore } from "@/stores/rooms.js";
import JoinView from "../JoinView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}));

const text = en.invites.join;
const PREVIEW = {
  householdName: "Casa Pop",
  invitedBy: "Ana",
  expiresAt: "2026-12-16T10:00:00.000Z",
  alreadyMember: false,
};
// The same format as the page, so the expectation does not depend on the machine's zone.
const formatDate = (iso) =>
  new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

// A minimal router: the real route table pulls in every page.
async function mountView({ householdIds = ["h1"] } = {}) {
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "today", component: empty },
      { path: "/join/:token", name: "join", component: empty },
    ],
  });
  router.push("/join/tok");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = householdIds;
  const wrapper = mount(JoinView, {
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, router, pinia };
}

describe("JoinView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("previews the invite and joins: the joined household becomes current and Today opens", async () => {
    get.mockResolvedValue(PREVIEW);
    post.mockResolvedValue({ householdId: "h2" });
    const { wrapper, router, pinia } = await mountView();
    const rooms = useRoomsStore(pinia);
    const chores = useChoresStore(pinia);
    vi.spyOn(rooms, "reset");
    vi.spyOn(chores, "reset");

    expect(get).toHaveBeenCalledWith("/invites/tok");
    expect(wrapper.get('[data-testid="join-household"]').text()).toBe(
      "Casa Pop",
    );
    expect(wrapper.text()).toContain("Invited by Ana");
    expect(wrapper.text()).toContain(
      `Valid until ${formatDate(PREVIEW.expiresAt)}`,
    );

    await wrapper.get('[data-testid="join-button"]').trigger("click");
    await flushPromises();

    expect(post).toHaveBeenCalledWith("/invites/tok/accept");
    expect(useHouseholdStore(pinia).currentId).toBe("h2");
    expect(rooms.reset).toHaveBeenCalled();
    expect(chores.reset).toHaveBeenCalled();
    expect(router.currentRoute.value.name).toBe("today");
  });

  it("offers Open Today instead of Join to a member, which makes the invited household current (R10)", async () => {
    get.mockResolvedValue({ ...PREVIEW, alreadyMember: true });
    post.mockResolvedValue({ householdId: "h1" });
    patch.mockResolvedValue({
      householdIds: ["h1", "h2"],
      currentHouseholdId: "h1",
    });
    const { wrapper, router, pinia } = await mountView({
      householdIds: ["h1", "h2"],
    });

    expect(wrapper.find('[data-testid="join-button"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="join-already-member"]').text()).toBe(
      text.alreadyMember,
    );

    await wrapper.get('[data-testid="join-open-today"]').trigger("click");
    await flushPromises();

    expect(post).toHaveBeenCalledWith("/invites/tok/accept");
    expect(patch).toHaveBeenCalledWith("/me", { currentHouseholdId: "h1" });
    expect(useHouseholdStore(pinia).currentId).toBe("h1");
    expect(router.currentRoute.value.name).toBe("today");
  });

  it.each([
    [410, text.expired],
    [404, text.notFound],
  ])(
    "shows the link's own message and no Join when the preview answers %i",
    async (status, message) => {
      get.mockRejectedValue(new ApiError(status, "developer text"));
      const { wrapper } = await mountView({ householdIds: [] });

      expect(wrapper.get('[data-testid="join-message"]').text()).toBe(message);
      expect(wrapper.find('[data-testid="join-button"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="join-retry"]').exists()).toBe(false);
    },
  );

  it("shows that the household is full when the join answers 409, and hides Join", async () => {
    get.mockResolvedValue(PREVIEW);
    post.mockRejectedValue(new ApiError(409, "developer text"));
    const { wrapper, router } = await mountView();

    await wrapper.get('[data-testid="join-button"]').trigger("click");
    await flushPromises();

    expect(wrapper.get('[data-testid="join-message"]').text()).toBe(text.full);
    expect(wrapper.find('[data-testid="join-button"]').exists()).toBe(false);
    expect(router.currentRoute.value.name).toBe("join");
  });
});
