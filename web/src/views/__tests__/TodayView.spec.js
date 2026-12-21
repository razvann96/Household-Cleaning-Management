import { mdiCheck, mdiSpray } from "@mdi/js";
import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { h } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VSelect } from "vuetify/components";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { ApiError, del, get, patch, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import roCalendar from "@/i18n/locales/calendar/ro.json";
import { formatDay } from "@/planActions.js";
import roAway from "@/i18n/locales/away/ro.json";
import roErrors from "@/i18n/locales/errors/ro.json";
import roPages from "@/i18n/locales/pages/ro.json";
import roRooms from "@/i18n/locales/rooms/ro.json";
import en from "@/i18n/locales/today/en.json";
import ro from "@/i18n/locales/today/ro.json";
import { watchHousehold } from "@/householdListener.js";
import roPhoto from "@/i18n/locales/photo/ro.json";
import { pickImage, uploadPhoto } from "@/photos.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  patch: vi.fn(),
}));
// jsdom has no picker or canvas: the pick and the upload are mocked, the rest of photos.js is real.
vi.mock("@/photos.js", async (importOriginal) => ({
  ...(await importOriginal()),
  pickImage: vi.fn(),
  uploadPhoto: vi.fn(),
}));
// No real Firestore (TEST-5): the tests call the listener callbacks themselves.
vi.mock("@/householdListener.js");
const stop = vi.fn();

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
const OKAY = { percent: 72, level: "okay" };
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
  useAuthStore(pinia).user = { uid: "u1", displayName: "Ana" };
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
    watchHousehold.mockReturnValue(stop); // resetAllMocks cleared it
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  enableAutoUnmount(afterEach);

  describe("live updates", () => {
    const listener = () => watchHousehold.mock.calls[0][0];
    const chipText = (wrapper) =>
      wrapper.find('[data-testid="live-chip"]').exists()
        ? wrapper.get('[data-testid="live-chip"]').text()
        : null;

    it("listens to the household from the earliest start of the plan's day, refetches the plan on a change without the loading state, and stops on unmount", async () => {
      get.mockResolvedValueOnce(PLAN);
      const wrapper = await mountToday();

      expect(watchHousehold).toHaveBeenCalledOnce();
      expect(listener()).toMatchObject({
        householdId: "h1",
        since: new Date("2026-12-06T10:00:00Z"),
      });

      let answer;
      get.mockReturnValue(
        new Promise((resolve) => {
          answer = resolve;
        }),
      );
      listener().onChange();
      await flushPromises();
      expect(get).toHaveBeenCalledTimes(2);
      expect(wrapper.find(".v-progress-circular").exists()).toBe(false);
      expect(rows(wrapper)).toHaveLength(2);

      answer(planOf([PLANTS])); // the same day: the listeners stay
      await flushPromises();
      expect(rows(wrapper)).toHaveLength(1);
      expect(wrapper.text()).not.toContain("Wipe the hob");
      expect(watchHousehold).toHaveBeenCalledOnce();
      expect(stop).not.toHaveBeenCalled();

      wrapper.unmount();
      expect(stop).toHaveBeenCalledOnce();
    });

    it("shows Live once both listeners work, and Updates paused after an error while the plan and Done keep working", async () => {
      get.mockResolvedValueOnce(PLAN).mockResolvedValue(planOf([PLANTS]));
      post.mockResolvedValue(completionOf(HOB));
      const wrapper = await mountToday();
      expect(chipText(wrapper)).toBeNull();

      listener().onReady();
      await flushPromises();
      expect(chipText(wrapper)).toBe(ro.today.live.on);

      listener().onError(new Error("permission-denied"));
      await flushPromises();
      expect(chipText(wrapper)).toBe(ro.today.live.paused);
      expect(stop).toHaveBeenCalledOnce();
      expect(wrapper.find('[role="alert"]').exists()).toBe(false);
      expect(rows(wrapper)).toHaveLength(2);

      await click(rows(wrapper).at(0).get('[data-testid="done"]'));
      expect(post).toHaveBeenCalledOnce();
      expect(rows(wrapper)).toHaveLength(1);
      expect(chipText(wrapper)).toBe(ro.today.live.paused);

      get.mockResolvedValue(PLAN);
      const english = await mountToday("en");
      watchHousehold.mock.lastCall[0].onReady();
      await flushPromises();
      expect(chipText(english)).toBe(en.today.live.on);
      watchHousehold.mock.lastCall[0].onError(new Error("unavailable"));
      await flushPromises();
      expect(chipText(english)).toBe(en.today.live.paused);
    });
  });

  it("shows the plan at /: the minutes summary and one row per chore with its details and a named Done button", async () => {
    get.mockResolvedValue(PLAN);

    const wrapper = await mountToday();

    expect(get).toHaveBeenCalledExactlyOnceWith(PLAN_PATH);
    expect(wrapper.get("h1").text()).toBe(roPages.pages.today.title);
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

  it("links to the calendar from the loaded page (T15)", async () => {
    get.mockResolvedValue(PLAN);

    const wrapper = await mountToday();

    const link = wrapper.get('[data-testid="calendar-open"]');
    expect(link.attributes("href")).toBe("/calendar");
    expect(link.text()).toBe(roCalendar.calendar.open);
  });

  it("shows a plan row's action icon, and the icon and text of its Done button", async () => {
    get.mockResolvedValue(planOf([{ ...HOB, action: "wipe" }]));

    const wrapper = await mountToday();

    const row = rows(wrapper).at(0);
    expect(row.get('[data-testid="chore-icon"] svg path').attributes("d")).toBe(
      mdiSpray,
    );
    const done = row.get('[data-testid="done"]');
    expect(done.get("svg path").attributes("d")).toBe(mdiCheck);
    expect(done.text()).toBe(ro.today.done);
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
    expect(messageText(wrapper)).toBe(
      `${ro.today.error.complete} ${roErrors.errors.server}`,
    );
    expect(get).toHaveBeenCalledOnce();

    post.mockRejectedValueOnce(new ApiError(409, "already completed"));
    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(messageText(wrapper)).toBe(ro.today.alreadyRecorded.today);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("shows no Done error when the household changed during the request, as in a removal exit (F3)", async () => {
    get.mockResolvedValue(PLAN);
    const wrapper = await mountToday();
    const household = useHouseholdStore();
    household.householdIds = ["h2", "h1"];
    // The real order: the error hook's dropHousehold changes currentId inside send(), before the throw.
    post.mockImplementation(async () => {
      household.householdIds = household.householdIds.filter(
        (id) => id !== "h1",
      );
      throw new ApiError(403, "Not a member of this household");
    });

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(household.currentId).toBe("h2");
    expect(messageText(wrapper)).toBeNull();
  });

  it("shows no Undo error when the household changed during the request, as in a removal exit", async () => {
    get.mockResolvedValue(PLAN);
    post.mockResolvedValue(completionOf(HOB));
    const wrapper = await mountToday();
    const household = useHouseholdStore();
    household.householdIds = ["h2", "h1"];
    del.mockImplementation(async () => {
      household.householdIds = household.householdIds.filter(
        (id) => id !== "h1",
      );
      throw new ApiError(403, "Not a member of this household");
    });

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));
    await click(inBody('[data-testid="undo"]'));

    expect(household.currentId).toBe("h2");
    expect(messageText(wrapper)).toBeNull();
  });

  it("drops a shown Done error when the current household changes later, as after a switch", async () => {
    get.mockResolvedValue(PLAN);
    post.mockRejectedValue(new ApiError(500, "Internal Server Error"));
    const wrapper = await mountToday();
    const household = useHouseholdStore();

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));
    expect(messageText(wrapper)).not.toBeNull();

    household.householdIds = ["h1", "h2"]; // currentId falls back to the newest, h2
    await flushPromises();

    expect(messageText(wrapper)).toBeNull();
  });

  it("closes the open snackbar when the current household changes", async () => {
    get.mockResolvedValue(PLAN);
    post.mockResolvedValue(completionOf(HOB));
    const wrapper = await mountToday();
    const activeUndo = () =>
      document.body.querySelector('.v-overlay--active [data-testid="undo"]');
    await click(rows(wrapper).at(0).get('[data-testid="done"]'));
    await vi.waitFor(() => expect(activeUndo()).not.toBeNull());

    useHouseholdStore().householdIds = ["h1", "h2"]; // currentId falls back to the newest, h2
    await flushPromises();

    // A closed snackbar stays in the DOM; only its overlay turns inactive.
    await vi.waitFor(() => expect(activeUndo()).toBeNull());
  });

  it("says why a Done failed: no response shows the network reason", async () => {
    get.mockResolvedValue(PLAN);
    post.mockRejectedValue(new ApiError(0, "Network request failed"));
    const wrapper = await mountToday();

    await click(rows(wrapper).at(0).get('[data-testid="done"]'));

    expect(messageText(wrapper)).toBe(
      `${ro.today.error.complete} ${roErrors.errors.network}`,
    );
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

    expect(messageText(wrapper)).toBe(
      `${ro.today.error.undo} ${roErrors.errors.server}`,
    );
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
    expect(messageText(wrapper)).toBe(
      `${ro.today.error.undo} ${roErrors.errors.server}`,
    );
  });

  it("shows the load error with a retry that loads the plan, and the empty text for a day without chores", async () => {
    get
      .mockRejectedValueOnce(new ApiError(500, "boom"))
      .mockResolvedValue(PLAN);
    const wrapper = await mountToday();

    expect(wrapper.get('[role="alert"]').text()).toBe(
      `${ro.today.error.load} ${roErrors.errors.server}`,
    );
    await click(wrapper.get('[data-testid="plan-retry"]'));

    expect(get).toHaveBeenCalledTimes(2);
    expect(rows(wrapper)).toHaveLength(2);

    get.mockResolvedValue(planOf([], []));
    const empty = await mountToday();
    expect(empty.get('[role="status"]').text()).toBe(ro.today.empty);
  });

  it("shows the summary, the Done label, the later header and the home line in English", async () => {
    get.mockResolvedValue({ ...planOf([HOB], [PLANTS]), freshness: OKAY });

    const wrapper = await mountToday("en");

    expect(wrapper.get('[data-testid="freshness-line"]').text()).toBe(
      "Home: 72 % · Okay",
    );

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

  describe("the home freshness", () => {
    const line = (wrapper) => wrapper.find('[data-testid="freshness-line"]');

    it("shows a tinted home line linking to Rooms on a plan with chores, an empty plan and an away plan", async () => {
      for (const plan of [
        PLAN,
        planOf([], []),
        { ...planOf([], []), away: { from: "2026-12-04", to: "2026-12-20" } },
      ]) {
        get.mockResolvedValue({ ...plan, freshness: OKAY });

        const wrapper = await mountToday();

        expect(line(wrapper).text()).toBe(
          `Casa: 72 % · ${roRooms.rooms.freshness.levels.okay}`,
        );
        expect(line(wrapper).classes()).toEqual(
          expect.arrayContaining(["fresh-tint", "fresh-okay"]),
        );
        expect(line(wrapper).attributes("href")).toBe("/rooms");
        wrapper.unmount();
      }
    });

    it("shows no home line without a score or when the plan failed to load", async () => {
      get.mockResolvedValue({ ...PLAN, freshness: null });
      expect(line(await mountToday()).exists()).toBe(false);

      get.mockRejectedValue(new ApiError(500, "boom"));
      expect(line(await mountToday()).exists()).toBe(false);
    });

    it("follows the plan: after Done the refreshed score shows without a remount", async () => {
      get
        .mockResolvedValueOnce({
          ...PLAN,
          freshness: { percent: 50, level: "okay" },
        })
        .mockResolvedValue({
          ...planOf([PLANTS]),
          freshness: { percent: 75, level: "okay" },
        });
      post.mockResolvedValue(completionOf(HOB));
      const wrapper = await mountToday();
      expect(line(wrapper).text()).toContain("50 %");

      await click(rows(wrapper).at(0).get('[data-testid="done"]'));

      expect(get).toHaveBeenCalledTimes(2);
      expect(line(wrapper).text()).toContain("75 %");
    });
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

    describe("a photo after recording", () => {
      const addPhoto = () => inBody('[data-testid="add-photo"]');
      const FILE = new File(["x"], "hob.jpg", { type: "image/jpeg" });

      async function recordDone() {
        get.mockResolvedValue(PLAN);
        post.mockResolvedValue(completionOf(HOB));
        const wrapper = await mountToday();
        await click(rows(wrapper).at(0).get('[data-testid="done"]'));
        await vi.waitFor(() => expect(addPhoto().exists()).toBe(true));
        return wrapper;
      }

      it("offers Add photo next to Undo after Done, and none after Skip (R1)", async () => {
        const first = await recordDone();

        expect(addPhoto().text()).toBe(roPhoto.photo.add);
        expect(inBody('[data-testid="undo"]').exists()).toBe(true);

        first.unmount();
        document.body.innerHTML = "";
        const wrapper = await mountToday();
        await pick(rows(wrapper).at(0), "skipped");
        await vi.waitFor(() =>
          expect(snackbarText()).toContain(
            notice(ro, "skipped", { title: HOB.title }),
          ),
        );
        expect(addPhoto().exists()).toBe(false);
      });

      it("uploads the picked image for the completion and says so; a cancelled pick sends nothing (R2)", async () => {
        const wrapper = await recordDone();
        pickImage.mockResolvedValue(FILE);
        uploadPhoto.mockResolvedValue({});

        await click(addPhoto());

        expect(uploadPhoto).toHaveBeenCalledExactlyOnceWith(
          "h1",
          completionOf(HOB).completion,
          FILE,
        );
        expect(messageText(wrapper)).toBe(roPhoto.photo.added);

        uploadPhoto.mockClear();
        post.mockResolvedValue(completionOf(PLANTS));
        await click(rows(wrapper).at(1).get('[data-testid="done"]'));
        await vi.waitFor(() => expect(addPhoto().exists()).toBe(true));
        pickImage.mockResolvedValue(null);

        await click(addPhoto());

        expect(uploadPhoto).not.toHaveBeenCalled();
        expect(messageText(wrapper)).toBeNull();
      });

      it("shows the upload error with its reason, and the read error for a file that is not an image (R4)", async () => {
        const wrapper = await recordDone();
        pickImage.mockResolvedValue(FILE);
        uploadPhoto.mockRejectedValueOnce(new ApiError(413, "too large"));

        await click(addPhoto());

        expect(messageText(wrapper)).toBe(
          `${roPhoto.photo.error.upload} ${roErrors.errors.server}`,
        );

        post.mockResolvedValue(completionOf(PLANTS));
        await click(rows(wrapper).at(1).get('[data-testid="done"]'));
        await vi.waitFor(() => expect(addPhoto().exists()).toBe(true));
        uploadPhoto.mockRejectedValueOnce(new Error("decode"));

        await click(addPhoto());

        expect(messageText(wrapper)).toBe(roPhoto.photo.error.read);
      });

      it("uploads to the household of the tap and says nothing when the household changed while the picker was open (R3)", async () => {
        const wrapper = await recordDone();
        let choose;
        pickImage.mockReturnValue(new Promise((resolve) => (choose = resolve)));
        uploadPhoto.mockResolvedValue({});

        await click(addPhoto());
        useHouseholdStore().householdIds = ["h1", "h2"]; // currentId falls back to the newest, h2
        choose(FILE);
        await flushPromises();

        expect(uploadPhoto).toHaveBeenCalledExactlyOnceWith(
          "h1",
          expect.anything(),
          FILE,
        );
        expect(messageText(wrapper)).toBeNull();
      });

      it("shows no upload error when the household changed during the upload, as in a removal exit", async () => {
        const wrapper = await recordDone();
        const household = useHouseholdStore();
        household.householdIds = ["h2", "h1"];
        pickImage.mockResolvedValue(FILE);
        uploadPhoto.mockImplementation(async () => {
          household.householdIds = household.householdIds.filter(
            (id) => id !== "h1",
          );
          throw new ApiError(403, "Not a member of this household");
        });

        await click(addPhoto());

        expect(household.currentId).toBe("h2");
        expect(messageText(wrapper)).toBeNull();
      });
    });
  });

  describe("a room check-off", () => {
    const KITCHEN = { id: "k", name: "Kitchen" };
    const BATHROOM = { id: "b", name: "Bathroom" };
    const kitchen = (id, title, due, assignee = null) => ({
      id,
      title,
      room: KITCHEN,
      due,
      assignee,
    });
    // Two of the five Kitchen chores are assigned to another member; two are due.
    const ROOM_CHORES = [
      kitchen("k1", "Wipe the hob", "overdue", "u2"),
      kitchen("k2", "Mop the floor", "today"),
      kitchen("k3", "Descale the kettle", "upcoming", "u2"),
      kitchen("k4", "Clean the oven", "upcoming"),
      kitchen("k5", "Defrost the freezer", null),
      { id: "b1", title: "Scrub the tub", room: BATHROOM, due: "today" },
    ];
    const ROOM_PATH = "/households/h1/rooms/k/completions";
    const roomCompletion = (id, status) => ({
      id: `${id}--2026-12-07`,
      chore: { id },
      room: KITCHEN,
      status,
    });
    const ANSWER = {
      completions: [
        roomCompletion("k1", "done"),
        roomCompletion("k2", "skipped"),
      ],
      chores: [],
      skipped: [],
    };

    // By path, so the order of the plan and chores GETs does not matter.
    function routeGet(chores = async () => ROOM_CHORES) {
      get.mockImplementation(async (path) => {
        if (path === PLAN_PATH) {
          return planOf([]);
        }
        return path === "/households/h1/chores"
          ? chores()
          : { timezone: "Europe/Bucharest", members: {} };
      });
    }
    const planGets = () =>
      get.mock.calls.filter(([path]) => path === PLAN_PATH).length;
    const roomRows = () => [
      ...document.body.querySelectorAll('[data-testid="room-chore"]'),
    ];
    const checkbox = (row) =>
      new DOMWrapper(row.querySelector('input[type="checkbox"]'));
    const rowOf = (title) =>
      roomRows().find((row) => row.textContent.includes(title));
    const save = () => inBody('[data-testid="room-save"]');

    async function openKitchen(wrapper) {
      await click(wrapper.get('[data-testid="room-open"]'));
      await wrapper.findComponent(VSelect).setValue("k");
      await flushPromises();
    }
    async function pickSkip(title) {
      const skip = [...rowOf(title).querySelectorAll("button")].find(
        (button) => button.textContent.trim() === ro.today.actions.skipped,
      );
      await click(new DOMWrapper(skip));
    }
    async function saveKitchen(wrapper, minutes) {
      await openKitchen(wrapper);
      await pickSkip("Mop the floor");
      await inBody('[data-testid="room-minutes"] input').setValue(minutes);
      await click(save());
    }

    it("opens from an empty plan with every chore of the picked room, the due ones ticked as Done, in Romanian and labelled", async () => {
      routeGet();
      const wrapper = await mountToday();
      expect(get).toHaveBeenCalledExactlyOnceWith(PLAN_PATH); // the chores load on opening only

      await openKitchen(wrapper);

      const select = wrapper.findComponent(VSelect);
      expect(select.props("items").map(({ name }) => name)).toEqual([
        "Bathroom",
        "Kitchen",
      ]);
      expect(document.body.textContent).toContain(ro.today.room.title);
      expect(save().text()).toBe(ro.today.room.save);
      expect(roomRows()).toHaveLength(5);
      const ticked = roomRows().filter((row) => checkbox(row).element.checked);
      expect(
        ticked.map((row) => row.querySelector("label").textContent),
      ).toEqual(["Wipe the hob", "Mop the floor"]);
      for (const row of roomRows()) {
        const label = row.querySelector("label");
        expect(label.getAttribute("for")).toBe(checkbox(row).element.id);
      }
      const toggle = rowOf("Wipe the hob").querySelector('[role="group"]');
      expect(toggle.getAttribute("aria-label")).toBe(
        "Starea pentru Wipe the hob",
      );
      expect(toggle.querySelector(".v-btn--active").textContent.trim()).toBe(
        ro.today.done,
      );
      expect(save().attributes()).not.toHaveProperty("disabled");

      await checkbox(rowOf("Wipe the hob")).setValue(false);
      await checkbox(rowOf("Mop the floor")).setValue(false);

      expect(save().attributes()).toHaveProperty("disabled");
      expect(rowOf("Wipe the hob").querySelector('[role="group"]')).toBeNull();

      await checkbox(rowOf("Clean the oven")).setValue(true);
      expect(
        rowOf("Clean the oven")
          .querySelector(".v-btn--active")
          .textContent.trim(),
      ).toBe(ro.today.done);
    });

    it("draws every checkbox with an inline SVG, a tick only on the ticked rows (no icon font, D32)", async () => {
      routeGet();
      const wrapper = await mountToday();

      await openKitchen(wrapper);

      const drawn = roomRows().map((row) => {
        const paths = row.querySelectorAll(".v-selection-control svg path");
        expect(paths).toHaveLength(1);
        return paths[0].getAttribute("d").includes("M8 12");
      });
      expect(drawn).toEqual([true, true, false, false, false]);
    });

    it("saves the ticked chores with their status and the minutes, closes, refetches the plan and names the counts", async () => {
      routeGet();
      post.mockResolvedValue(ANSWER);
      const wrapper = await mountToday();

      await saveKitchen(wrapper, "45");

      expect(post).toHaveBeenCalledExactlyOnceWith(ROOM_PATH, {
        chores: [
          { id: "k1", status: "done" },
          { id: "k2", status: "skipped" },
        ],
        minutes: 45,
      });
      // A closed dialog stays in the DOM; only its overlay turns inactive.
      expect(
        document.body.querySelector(
          '.v-overlay--active [data-testid="room-save"]',
        ),
      ).toBeNull();
      expect(planGets()).toBe(2);
      await vi.waitFor(() =>
        expect(inBody('[data-testid="undo-snackbar"]').text()).toContain(
          "Kitchen: făcute: 1, sărite: 1",
        ),
      );
    });

    it("undoes the whole room: one DELETE per completion, then the plan", async () => {
      routeGet();
      post.mockResolvedValue(ANSWER);
      del.mockResolvedValue(null);
      const wrapper = await mountToday();
      await saveKitchen(wrapper, "");

      await vi.waitFor(() =>
        expect(inBody('[data-testid="undo"]').exists()).toBe(true),
      );
      await click(inBody('[data-testid="undo"]'));

      expect(del.mock.calls).toEqual([
        [`${completionsPath("k1")}/k1--2026-12-07`],
        [`${completionsPath("k2")}/k2--2026-12-07`],
      ]);
      expect(planGets()).toBe(3);
      expect(messageText(wrapper)).toBeNull();
    });

    it("keeps the dialog and its ticks on a failed save, shows a minutes error by the field, and sends nothing past 600", async () => {
      routeGet();
      post.mockRejectedValueOnce(new ApiError(500, "boom"));
      const wrapper = await mountToday();

      await saveKitchen(wrapper, "45");

      expect(
        document.body.querySelector(
          '.v-overlay--active [data-testid="room-save"]',
        ),
      ).not.toBeNull();
      expect(roomRows()).toHaveLength(5);
      expect(checkbox(rowOf("Wipe the hob")).element.checked).toBe(true);
      expect(inBody('[data-testid="room-error"]').text()).toBe(
        `${ro.today.room.error.save} ${roErrors.errors.server}`,
      );
      expect(planGets()).toBe(1);

      post.mockRejectedValueOnce(
        new ApiError(400, "Invalid completion", { minutes: "too many" }),
      );
      await click(save());

      expect(inBody('[data-testid="room-minutes"]').text()).toContain(
        ro.today.room.minutesRange,
      );
      expect(document.body.textContent).not.toContain("too many");
      expect(
        document.body.querySelector('[data-testid="room-error"]'),
      ).toBeNull();

      await inBody('[data-testid="room-minutes"] input').setValue("601");
      await click(save());

      expect(post).toHaveBeenCalledTimes(2);
      expect(inBody('[data-testid="room-minutes"]').text()).toContain(
        ro.today.room.minutesRange,
      );
    });

    it("shows the chores' load error with a Retry that loads them again", async () => {
      let loads = 0;
      routeGet(async () => {
        loads += 1;
        if (loads === 1) {
          throw new ApiError(500, "boom");
        }
        return ROOM_CHORES;
      });
      const wrapper = await mountToday();

      await click(wrapper.get('[data-testid="room-open"]'));

      expect(document.body.textContent).toContain(ro.today.room.loadError);
      await click(inBody('[data-testid="room-retry"]'));

      expect(loads).toBe(2);
      expect(wrapper.findComponent(VSelect).exists()).toBe(true);
    });
  });
  describe("an away day", () => {
    const AWAY = { from: "2026-12-04", to: "2026-12-20" };
    const awayPlan = (away = AWAY) => ({ ...planOf([], []), away });
    const texts = roAway.away.today;

    // Only Date: "I'm back" checks the API's UTC limit against the clock (D135).
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("shows that the member is away until the last day, with I'm back, instead of the chores or the empty text", async () => {
      get.mockResolvedValue(awayPlan());

      const wrapper = await mountToday();

      expect(wrapper.get('[data-testid="away-today"]').text()).toContain(
        texts.message.replace("{to}", formatDay(AWAY.to, "ro")),
      );
      expect(wrapper.get('[data-testid="away-back"]').text()).toBe(texts.back);
      expect(rows(wrapper)).toHaveLength(0);
      expect(wrapper.text()).not.toContain(ro.today.empty);
    });

    it("ends the period yesterday on I'm back and loads the plan again; a period from today is cleared", async () => {
      get.mockResolvedValueOnce(awayPlan()).mockResolvedValue(PLAN);
      patch.mockResolvedValue({ locale: "ro" });
      const wrapper = await mountToday();

      await click(wrapper.get('[data-testid="away-back"]'));

      expect(patch).toHaveBeenCalledWith("/me", {
        away: { from: AWAY.from, to: "2026-12-06" },
      });
      expect(get).toHaveBeenCalledTimes(2);
      expect(rows(wrapper)).toHaveLength(2);

      get.mockResolvedValueOnce(
        awayPlan({ from: "2026-12-07", to: "2026-12-20" }),
      );
      const today = await mountToday();
      await click(today.get('[data-testid="away-back"]'));

      expect(patch).toHaveBeenLastCalledWith("/me", { away: null });
    });

    it("keeps the away state with an error when I'm back fails", async () => {
      get.mockResolvedValue(awayPlan());
      patch.mockRejectedValue(new ApiError(500, "boom"));
      const wrapper = await mountToday();

      await click(wrapper.get('[data-testid="away-back"]'));

      expect(wrapper.get('[data-testid="away-error"]').text()).toBe(
        `${texts.error} ${roErrors.errors.server}`,
      );
      expect(wrapper.find('[data-testid="away-back"]').exists()).toBe(true);
      expect(get).toHaveBeenCalledTimes(1);
    });
  });
});
