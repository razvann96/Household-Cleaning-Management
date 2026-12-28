import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, get, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/onboarding/en.json";
import ro from "@/i18n/locales/onboarding/ro.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";
import { useInstallStore } from "@/stores/install.js";
import { useRoomsStore } from "@/stores/rooms.js";
import OnboardingView from "../OnboardingView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
}));

const rooms = (n) => Array.from({ length: n }, (_, i) => `room-${i}`);
// In ID order, as the API answers (KI-chore-catalog-api-1).
const TEMPLATES = [
  { id: "apartment", roomTypes: rooms(7) },
  { id: "house", roomTypes: rooms(11) },
  { id: "studio", roomTypes: rooms(4) },
];

async function mountView({
  householdIds = [],
  templates = TEMPLATES,
  locale = "en",
} = {}) {
  get.mockResolvedValue(templates);
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push("/onboarding");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = householdIds;
  const wrapper = mount(OnboardingView, {
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, router, pinia };
}

async function chooseAndCreate(wrapper, templateId, name) {
  await wrapper.get(`[data-testid="template-${templateId}"]`).trigger("click");
  if (name !== undefined) {
    await wrapper.get('[data-testid="household-name"] input').setValue(name);
  }
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("OnboardingView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the templates from the smallest home to the largest, with their room counts", async () => {
    const { wrapper } = await mountView();

    const cards = wrapper.findAll('[data-testid^="template-"]');
    expect(get).toHaveBeenCalledWith("/catalog/templates");
    expect(cards.map((c) => c.get(".v-card-title").text())).toEqual([
      "Studio",
      "2–3 room apartment",
      "House",
    ]);
    expect(cards.map((c) => c.get(".v-card-subtitle").text())).toEqual([
      "4 rooms",
      "7 rooms",
      "11 rooms",
    ]);
  });

  it("shows an empty state with the invite hint, and no cards or form, without templates", async () => {
    for (const [locale, texts] of [
      ["en", en],
      ["ro", ro],
    ]) {
      const { wrapper } = await mountView({ templates: [], locale });

      expect(wrapper.get('[role="status"]').text()).toBe(
        texts.onboarding.empty,
      );
      expect(wrapper.get('[data-testid="onboarding-invite-hint"]').text()).toBe(
        texts.onboarding.emptyHint,
      );
      expect(wrapper.find('[data-testid^="template-"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="household-name"]').exists()).toBe(
        false,
      );
    }
  });

  it("shows the name message next to the field for a blank name or an API name error, and sends nothing blank", async () => {
    const { wrapper } = await mountView();

    await chooseAndCreate(wrapper, "studio", "   ");

    const field = () => wrapper.get('[data-testid="household-name"]');
    expect(field().text()).toContain(en.onboarding.error.name);
    expect(post).not.toHaveBeenCalled();

    post.mockRejectedValue(
      new ApiError(400, "Invalid body", { name: "name is too long" }),
    );
    await chooseAndCreate(wrapper, "studio", "Home");

    expect(post).toHaveBeenCalledTimes(1);
    expect(field().text()).toContain(en.onboarding.error.name);
    expect(wrapper.text()).not.toContain("name is too long");
  });

  it("checks the household name when the field loses focus", async () => {
    const { wrapper } = await mountView();
    await wrapper.get('[data-testid="template-studio"]').trigger("click");
    const input = wrapper.get('[data-testid="household-name"] input');

    await input.setValue("");
    await input.trigger("blur");
    await flushPromises();

    expect(wrapper.get('[data-testid="household-name"]').text()).toContain(
      en.onboarding.error.name,
    );
    expect(post).not.toHaveBeenCalled();
  });

  it("creates the chosen template with the language and the time zone, then opens Rooms for the new household", async () => {
    post.mockResolvedValue({ id: "h2", name: "House" });
    const { wrapper, router, pinia } = await mountView({
      householdIds: ["h1"],
    });
    const roomsStore = useRoomsStore(pinia);
    roomsStore.rooms = [{ id: "old" }];
    roomsStore.state = "loaded";

    await chooseAndCreate(wrapper, "house");

    expect(post).toHaveBeenCalledWith("/households", {
      name: "House",
      templateId: "house",
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      locale: "en",
    });
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe("rooms"),
    );
    expect(useHouseholdStore(pinia).currentId).toBe("h2");
    expect(roomsStore.state).toBe("idle");
    expect(roomsStore.rooms).toEqual([]);
  });

  it("shows a translated error and stays when the household cannot be created", async () => {
    post.mockRejectedValue(new ApiError(409, "conflict"));
    const { wrapper, router, pinia } = await mountView({
      householdIds: ["h1"],
    });

    await chooseAndCreate(wrapper, "studio");

    // The text field's message area is an alert too, so match the texts.
    const alerts = wrapper.findAll('[role="alert"]').map((a) => a.text());
    expect(alerts).toContain(
      `${en.onboarding.error.create} ${enErrors.errors.conflict}`,
    );
    expect(router.currentRoute.value.name).toBe("onboarding");
    expect(useHouseholdStore(pinia).currentId).toBe("h1");
  });

  it("sends one create while the first is pending, even when the form is submitted again", async () => {
    let resolvePost;
    post.mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }),
    );
    const { wrapper } = await mountView();

    await chooseAndCreate(wrapper, "studio");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(post).toHaveBeenCalledTimes(1);
    resolvePost({ id: "h2", name: "Studio" });
    await flushPromises();
  });

  it("shows the install card when the browser can install the app", async () => {
    const { wrapper, pinia } = await mountView();

    useInstallStore(pinia).promptEvent = { prompt: vi.fn() };
    await flushPromises();

    expect(wrapper.get('[data-testid="install-card"]').isVisible()).toBe(true);
  });

  it("links back to Rooms only when the user already has a household", async () => {
    const { wrapper: withHousehold } = await mountView({
      householdIds: ["h1"],
    });
    expect(
      withHousehold.get('[data-testid="onboarding-back"]').attributes("href"),
    ).toBe("/rooms");

    const { wrapper: withoutHousehold } = await mountView();
    expect(
      withoutHousehold.find('[data-testid="onboarding-back"]').exists(),
    ).toBe(false);
  });
});
