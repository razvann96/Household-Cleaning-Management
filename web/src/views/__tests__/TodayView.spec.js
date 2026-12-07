import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { h } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { ApiError, del, get, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { formatDay } from "@/planActions.js";
import roPages from "@/i18n/locales/pages/ro.json";
import roRooms from "@/i18n/locales/rooms/ro.json";
import en from "@/i18n/locales/today/en.json";
import ro from "@/i18n/locales/today/ro.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

// The snackbar is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

const HOB = {
  id: "c1",
  title: "Wipe the hob",
  room: { id: "k", name: "Kitchen" },
  minutes: 10,
  due: "overdue",
};
const PLANTS = {
  id: "c2",
  title: "Water the plants",
  room: { id: "l", name: "Living" },
  minutes: 5,
  due: "today",
};
const planOf = (chores, later = []) => ({
  day: "2026-12-07",
  budget: 30,
  used: 10,
  left: 20,
  chores,
  later,
});
const PLAN = planOf([HOB, PLANTS]);
const completionOf = (chore) => ({
  completion: {
    id: `${chore.id}--2026-12-07`,
    chore: { id: chore.id, title: chore.title },
  },
  chore,
});

const PLAN_PATH = "/households/h1/plan/today";
const completionsPath = (choreId) =>
  `/households/h1/chores/${choreId}/completions`;

// Through the real route table, so the test sees what "/" renders.
async function mountToday(locale = "ro") {
  const router = createRouter({ history: createMemoryHistory(), routes });
  router.push("/");
  await router.isReady();
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  const wrapper = mount(
    { render: () => h(RouterView) },
    {
      attachTo: document.body,
      global: {
        plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
      },
    },
  );
  await flushPromises();
  return wrapper;
}

async function click(target) {
  await target.trigger("click");
  await flushPromises();
}

const rows = (wrapper) => wrapper.findAll("li");
const messageText = (wrapper) =>
  wrapper.find('[data-testid="plan-message"]').exists()
    ? wrapper.get('[data-testid="plan-message"]').text()
    : null;

describe("TodayView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  enableAutoUnmount(afterEach);

  it("shows the plan at /: the minutes summary and one row per chore with its details and a named Done button", async () => {
    get.mockResolvedValue(PLAN);

    const wrapper = await mountToday();

    expect(get).toHaveBeenCalledExactlyOnceWith(PLAN_PATH);
    expect(wrapper.get("h1").text()).toBe(roPages.pages.today.title);
    expect(wrapper.text()).not.toContain(roPages.pages.comingSoon);
    expect(wrapper.get('[data-testid="plan-summary"]').text()).toBe(
      "Mai ai 20 din 30 min · 10 min făcute",
    );
    expect(rows(wrapper)).toHaveLength(2);
    const first = rows(wrapper).at(0);
    expect(first.text()).toContain("Wipe the hob");
    expect(first.text()).toContain("Kitchen");
    expect(first.text()).toContain("10 min");
    expect(first.get('[data-testid="due-badge"]').text()).toBe(
      roRooms.rooms.due.overdue,
    );
    const done = first.get('[data-testid="done"]');
    expect(done.text()).toBe(ro.today.done);
    expect(done.attributes("aria-label")).toBe("Gata: Wipe the hob");
  });

  it("keeps the later chores in a closed section that shows them when opened, and has no section without them", async () => {
    const later = ["Descale the kettle", "Clean the oven", "Wash the curtains"];
    get.mockResolvedValue(
      planOf(
        [HOB],
        later.map((title, index) => ({ ...PLANTS, id: `l${index}`, title })),
      ),
    );
    const wrapper = await mountToday();

    const section = wrapper.get('[data-testid="later"]');
    expect(section.text()).toContain("Dacă mai ai timp (3)");
    for (const title of later) {
      expect(wrapper.text()).not.toContain(title);
    }
    await click(section.get("button"));
    for (const title of later) {
      expect(wrapper.text()).toContain(title);
    }

    get.mockResolvedValue(PLAN);
    const without = await mountToday();
    expect(without.find('[data-testid="later"]').exists()).toBe(false);
  });

  it("checks a chore off in one tap: one POST, the row leaves, the plan is fetched again, and Undo sends the DELETE", async () => {
    get.mockResolvedValueOnce(PLAN).mockResolvedValue(planOf([PLANTS]));
    post.mockResolvedValue(completionOf(HOB));
    del.mockResolvedValue(null);
    const wrapper = await mountToday();

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(post).toHaveBeenCalledExactlyOnceWith(completionsPath("c1"), {
      status: "done",
    });
    expect(rows(wrapper)).toHaveLength(1);
    expect(wrapper.text()).not.toContain("Wipe the hob");
    expect(get).toHaveBeenCalledTimes(2);
    await vi.waitFor(() =>
      expect(inBody('[data-testid="undo-snackbar"]').text()).toContain(
        "Wipe the hob: gata",
      ),
    );

    await click(inBody('[data-testid="undo"]'));

    expect(del).toHaveBeenCalledExactlyOnceWith(
      `${completionsPath("c1")}/c1--2026-12-07`,
    );
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("keeps the row with an error when the POST fails, and fetches the plan again when the chore was already done", async () => {
    get.mockResolvedValue(PLAN);
    post.mockRejectedValueOnce(new ApiError(500, "boom"));
    const wrapper = await mountToday();

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(rows(wrapper)).toHaveLength(2);
    expect(messageText(wrapper)).toBe(ro.today.error.complete);
    expect(get).toHaveBeenCalledOnce();

    post.mockRejectedValueOnce(new ApiError(409, "already completed"));
    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(messageText(wrapper)).toBe(ro.today.alreadyRecorded.today);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("shows an error when Undo fails, and treats a 404 as undone", async () => {
    get.mockResolvedValue(PLAN);
    post
      .mockResolvedValueOnce(completionOf(HOB))
      .mockResolvedValueOnce(completionOf(PLANTS));
    del.mockRejectedValueOnce(new ApiError(500, "boom"));
    const wrapper = await mountToday();

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));
    await click(inBody('[data-testid="undo"]'));

    expect(messageText(wrapper)).toBe(ro.today.error.undo);
    expect(get).toHaveBeenCalledTimes(2); // the load and the Done's refresh

    del.mockRejectedValueOnce(new ApiError(404, "Completion not found"));
    await click(rows(wrapper).at(1).get('[data-testid="done"]'));
    await click(inBody('[data-testid="undo"]'));

    expect(del).toHaveBeenLastCalledWith(
      `${completionsPath("c2")}/c2--2026-12-07`,
    );
    expect(messageText(wrapper)).toBeNull();
    expect(get).toHaveBeenCalledTimes(4);
  });

  it("shows the Undo error with the empty text after the last chore was checked off", async () => {
    get.mockResolvedValueOnce(planOf([HOB])).mockResolvedValue(planOf([]));
    post.mockResolvedValue(completionOf(HOB));
    del.mockRejectedValue(new ApiError(500, "boom"));
    const wrapper = await mountToday();

    await click(wrapper.get('[data-testid="done"]'));
    await click(inBody('[data-testid="undo"]'));

    expect(wrapper.get('[role="status"]').text()).toBe(ro.today.empty);
    expect(messageText(wrapper)).toBe(ro.today.error.undo);
  });

  it("shows the load error with a retry that loads the plan, and the empty text for a day without chores", async () => {
    get
      .mockRejectedValueOnce(new ApiError(500, "boom"))
      .mockResolvedValue(PLAN);
    const wrapper = await mountToday();

    expect(wrapper.get('[role="alert"]').text()).toBe(ro.today.error.load);
    await click(wrapper.get('[data-testid="plan-retry"]'));

    expect(get).toHaveBeenCalledTimes(2);
    expect(rows(wrapper)).toHaveLength(2);

    get.mockResolvedValue(planOf([], []));
    const empty = await mountToday();
    expect(empty.get('[role="status"]').text()).toBe(ro.today.empty);
  });

  it("shows the summary, the Done label and the later header in English", async () => {
    get.mockResolvedValue(planOf([HOB], [PLANTS]));

    const wrapper = await mountToday("en");

    expect(wrapper.get('[data-testid="plan-summary"]').text()).toBe(
      "20 of 30 min left · 10 min done",
    );
    expect(wrapper.get('[data-testid="done"]').attributes("aria-label")).toBe(
      "Done: Wipe the hob",
    );
    expect(wrapper.get('[data-testid="later"]').text()).toContain(
      en.today.later.replace("{n}", "1"),
    );
  });

  describe("the other states", () => {
    // Menus and the dialog are teleported; a closed menu stays in the DOM, so read the newest open one.
    const openOverlay = () =>
      [...document.body.querySelectorAll(".v-overlay--active")].at(-1);
    const menuTexts = () =>
      [...openOverlay().querySelectorAll('[data-testid^="plan-"]')].map(
        (item) => item.textContent.trim(),
      );

    async function openMenu(row) {
      await click(row.get('[data-testid="plan-actions"]'));
    }
    async function pick(row, action) {
      await openMenu(row);
      await click(
        new DOMWrapper(
          openOverlay().querySelector(`[data-testid="plan-${action}"]`),
        ),
      );
    }
    const snackbarText = () => inBody('[data-testid="undo-snackbar"]').text();
    const notice = (messages, action, params) =>
      Object.entries(params).reduce(
        (text, [name, value]) => text.replace(`{${name}}`, value),
        messages.today.notice[action],
      );
    const ACTION_KEYS = ["partial", "skipped", "postponed", "yesterday"];

    it("gives a plan row and a later row a named ⋮ menu with the four actions", async () => {
      get.mockResolvedValue(planOf([HOB], [PLANTS]));
      const wrapper = await mountToday();
      await click(wrapper.get('[data-testid="later"] button'));

      for (const [index, chore] of [HOB, PLANTS].entries()) {
        const actions = rows(wrapper)
          .at(index)
          .get('[data-testid="plan-actions"]');
        expect(actions.attributes("aria-label")).toBe(
          roRooms.rooms.chore.actionsLabel.replace("{title}", chore.title),
        );
        await openMenu(rows(wrapper).at(index));
        expect(menuTexts()).toEqual(
          ACTION_KEYS.map((key) => ro.today.actions[key]),
        );
      }
    });

    it("skips a chore: one POST, the row leaves, the plan is fetched again and the notice says skipped", async () => {
      get.mockResolvedValueOnce(PLAN).mockResolvedValue(planOf([PLANTS]));
      post.mockResolvedValue(completionOf(HOB));
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "skipped");

      expect(post).toHaveBeenCalledExactlyOnceWith(completionsPath("c1"), {
        status: "skipped",
      });
      expect(rows(wrapper)).toHaveLength(1);
      expect(get).toHaveBeenCalledTimes(2);
      await vi.waitFor(() =>
        expect(snackbarText()).toContain(
          notice(ro, "skipped", { title: HOB.title }),
        ),
      );
    });

    it("records a chore as partly done without minutes", async () => {
      get.mockResolvedValue(PLAN);
      post.mockResolvedValue(completionOf(HOB));
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "partial");

      expect(post).toHaveBeenCalledExactlyOnceWith(completionsPath("c1"), {
        status: "partial",
      });
    });

    it("postpones a chore by a preset, names the day, and Undo deletes the returned completion", async () => {
      get.mockResolvedValue(PLAN);
      post.mockResolvedValue(completionOf(HOB));
      del.mockResolvedValue(null);
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "postponed");
      await click(inBody('[data-testid="postpone-in3"]'));

      expect(post).toHaveBeenCalledExactlyOnceWith(completionsPath("c1"), {
        status: "postponed",
        until: "2026-12-10",
      });
      await vi.waitFor(() =>
        expect(snackbarText()).toContain(
          notice(ro, "postponed", {
            title: HOB.title,
            day: formatDay("2026-12-10", "ro"),
          }),
        ),
      );

      await click(inBody('[data-testid="undo"]'));

      expect(del).toHaveBeenCalledExactlyOnceWith(
        `${completionsPath("c1")}/c1--2026-12-07`,
      );
      expect(get).toHaveBeenCalledTimes(3);
    });

    it("sends no postpone for a picked day past 30 days and shows the range error", async () => {
      get.mockResolvedValue(PLAN);
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "postponed");
      await new DOMWrapper(
        document.body.querySelector('input[type="date"]'),
      ).setValue("2027-01-07");
      await click(inBody('[data-testid="postpone-confirm"]'));

      expect(post).not.toHaveBeenCalled();
      expect(document.body.textContent).toContain(ro.today.postpone.range);
    });

    it("records a chore for the plan's yesterday, and a 409 shows the yesterday text and fetches the plan again", async () => {
      get.mockResolvedValue(PLAN);
      post.mockRejectedValue(new ApiError(409, "already completed"));
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "yesterday");

      expect(post).toHaveBeenCalledExactlyOnceWith(completionsPath("c1"), {
        status: "done",
        on: "2026-12-06",
      });
      expect(messageText(wrapper)).toBe(ro.today.alreadyRecorded.yesterday);
      expect(get).toHaveBeenCalledTimes(2);
    });

    it("disables Done and ⋮ on a row while its Skip is pending, so a tap sends no second POST", async () => {
      get.mockResolvedValue(PLAN);
      let answer;
      post.mockReturnValue(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
      const wrapper = await mountToday();

      await pick(rows(wrapper).at(0), "skipped");
      const row = rows(wrapper).at(0);
      expect(row.get('[data-testid="done"]').attributes()).toHaveProperty(
        "disabled",
      );
      expect(
        row.get('[data-testid="plan-actions"]').attributes(),
      ).toHaveProperty("disabled");
      await click(row.get('[data-testid="done"]'));

      expect(post).toHaveBeenCalledOnce();
      answer(completionOf(HOB));
      await flushPromises();
    });

    it("shows the actions, the presets and a notice in English", async () => {
      get.mockResolvedValue(PLAN);
      post.mockResolvedValue(completionOf(HOB));
      const wrapper = await mountToday("en");

      await openMenu(rows(wrapper).at(0));
      expect(menuTexts()).toEqual([
        "Partly done",
        "Skip",
        "Postpone…",
        "Did it yesterday",
      ]);
      await click(
        new DOMWrapper(
          openOverlay().querySelector('[data-testid="plan-postponed"]'),
        ),
      );
      for (const key of ["tomorrow", "in3", "nextWeek"]) {
        expect(inBody(`[data-testid="postpone-${key}"]`).text()).toBe(
          en.today.postpone[key],
        );
      }
      await click(inBody('[data-testid="postpone-tomorrow"]'));

      await vi.waitFor(() =>
        expect(snackbarText()).toContain(
          "Wipe the hob postponed to Tue, Dec 8",
        ),
      );
    });
  });
});
