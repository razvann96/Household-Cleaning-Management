import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter } from "vue-router";
import { VChip, VListItem, VMenu, VSelect } from "vuetify/components";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, getBlob } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { formatDay } from "@/planActions.js";
import roErrors from "@/i18n/locales/errors/ro.json";
import roPages from "@/i18n/locales/pages/ro.json";
import roPhoto from "@/i18n/locales/photo/ro.json";
import ro from "@/i18n/locales/history/ro.json";
import { pickImage, uploadPhoto } from "@/photos.js";
import { createAppVuetify } from "@/plugins/vuetify";
import { routes } from "@/router";
import { useHouseholdStore } from "@/stores/household.js";
import HistoryView from "../HistoryView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  getBlob: vi.fn(),
  del: vi.fn(),
}));
// jsdom has no picker or canvas: the pick and the upload are mocked, the rest of photos.js is real.
vi.mock("@/photos.js", async (importOriginal) => ({
  ...(await importOriginal()),
  pickImage: vi.fn(),
  uploadPhoto: vi.fn(),
}));

const FIRST = "/households/h1/completions";
const HOUSEHOLD = {
  id: "h1",
  timezone: "Europe/Bucharest",
  members: {
    u1: { name: "Ana", role: "owner" },
    u2: { name: "Dan", role: "member" },
  },
};
const ROOMS = [{ id: "k", name: "Kitchen" }];
const completion = (id, doneAt, fields = {}) => ({
  id,
  chore: { id, title: `Chore ${id}` },
  room: { id: "k", name: "Kitchen" },
  by: { uid: "u1", name: "Ana" },
  status: "done",
  doneAt,
  minutes: 15,
  ...fields,
});
const PAGE_1 = {
  completions: [
    completion("a", "2026-12-02T10:00:00.000Z", { status: "partial" }),
    completion("b", "2026-12-01T10:00:00.000Z"),
  ],
  next: "cursor-1",
};
const PAGE_2 = {
  completions: [completion("c", "2026-11-30T10:00:00.000Z")],
  next: null,
};

// The first page (with or without a filter), the rooms and the household; `more` answers the
// later pages.
function answer(first, more = async () => PAGE_2) {
  get.mockImplementation(async (path) => {
    if (path.split("?")[0] === FIRST) {
      return path.includes("after=") ? more(path) : first;
    }
    return path === "/households/h1/rooms" ? ROOMS : HOUSEHOLD;
  });
}

// A memory router with the real routes, opened at `url`: the view reads the filter from it.
// `appVuetify` gives Vuetify the app's i18n, as main.js does, for the texts Vuetify translates.
async function mountHistory(
  locale = "ro",
  url = "/history",
  appVuetify = false,
) {
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  const router = createRouter({ history: createMemoryHistory(), routes });
  const i18n = createAppI18n(locale);
  router.push(url);
  await router.isReady();
  const wrapper = mount(HistoryView, {
    attachTo: document.body,
    global: {
      plugins: [
        i18n,
        createAppVuetify(appVuetify ? i18n : undefined),
        pinia,
        router,
      ],
    },
  });
  await flushPromises();
  return { wrapper, router };
}

// jsdom has no IntersectionObserver: the end sentinel reports that it is visible, as the browser
// would when the user scrolls near the end; VInfiniteScroll then emits `load` with its own `done`.
async function reachEnd(wrapper) {
  wrapper
    .findComponent({ name: "VInfiniteScrollIntersect" })
    .vm.$emit("intersect", "end", true);
  await flushPromises();
}

const pageRequests = (search = "") =>
  get.mock.calls.filter(([path]) =>
    path.startsWith(`${FIRST}?${search}after=`),
  );
const firstPageRequests = () =>
  get.mock.calls.filter(
    ([path]) => path.split("?")[0] === FIRST && !path.includes("after="),
  );
// Emits a filter change and waits for the view's router.replace, then for the load it starts: the
// route component is lazy, so the navigation takes more than one flush.
async function change(router, emitChange) {
  const replace = vi.spyOn(router, "replace");
  emitChange();
  await replace.mock.results.at(-1)?.value;
  await flushPromises();
  return replace;
}
const select = (wrapper, testId) =>
  wrapper
    .findAllComponents(VSelect)
    .find((item) => item.attributes("data-testid") === testId);
const rowIds = (wrapper) =>
  wrapper
    .findAll('[data-testid="history-row"]')
    .map((row) => row.get(".text-body-1").text().replace("Chore ", ""));

describe("HistoryView", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  enableAutoUnmount(afterEach);

  it("shows the completions under day headers, with the translated status and the details (R8)", async () => {
    answer(PAGE_1);

    const { wrapper } = await mountHistory();

    expect(wrapper.get("h1").text()).toBe(roPages.pages.history.title);
    expect(wrapper.findAll("h2").map((h) => h.text())).toEqual([
      formatDay("2026-12-02", "ro"),
      formatDay("2026-12-01", "ro"),
    ]);
    const first = wrapper.get('[data-testid="history-row"]').text();
    expect(first).toContain("Chore a");
    expect(first).toContain(
      `Kitchen · Ana · ${ro.history.status.partial} · 15 min · 12:00`,
    );
  });

  it("loads the next page once at the end, then shows the end text and asks no more (R9)", async () => {
    answer(PAGE_1);
    const { wrapper } = await mountHistory();

    await reachEnd(wrapper);

    expect(pageRequests()).toEqual([[`${FIRST}?after=cursor-1`]]);
    expect(rowIds(wrapper)).toEqual(["a", "b", "c"]);
    expect(wrapper.get('[data-testid="history-end"]').text()).toBe(
      ro.history.end,
    );

    await reachEnd(wrapper);

    expect(pageRequests()).toHaveLength(1);
  });

  it("with no next page shows the end text without a request (R9)", async () => {
    answer({ ...PAGE_1, next: null });
    const { wrapper } = await mountHistory();

    await reachEnd(wrapper);

    expect(pageRequests()).toHaveLength(0);
    expect(wrapper.find('[data-testid="history-end"]').exists()).toBe(true);
  });

  it("a failed first page shows the reason, and Retry loads again (R12)", async () => {
    get.mockRejectedValue(new ApiError(0, "Network error"));
    const { wrapper } = await mountHistory();

    expect(wrapper.text()).toContain(ro.history.error.load);
    expect(wrapper.text()).toContain(roErrors.errors.network);

    answer(PAGE_1);
    await wrapper.get('[data-testid="history-retry"]').trigger("click");
    await flushPromises();

    expect(rowIds(wrapper)).toEqual(["a", "b"]);
  });

  it("a failed later page keeps the rows and shows the reason; Retry loads that page again (R12)", async () => {
    let failing = true;
    answer(PAGE_1, async () => {
      if (failing) {
        throw new ApiError(500, "Internal server error");
      }
      return PAGE_2;
    });
    const { wrapper } = await mountHistory();

    await reachEnd(wrapper);

    expect(rowIds(wrapper)).toEqual(["a", "b"]);
    expect(wrapper.text()).toContain(ro.history.error.more);
    expect(wrapper.text()).toContain(roErrors.errors.server);

    failing = false;
    await wrapper.get('[data-testid="history-more-retry"]').trigger("click");
    await flushPromises();

    expect(pageRequests()).toEqual([
      [`${FIRST}?after=cursor-1`],
      [`${FIRST}?after=cursor-1`],
    ]);
    expect(rowIds(wrapper)).toEqual(["a", "b", "c"]);
  });

  it("with no completions shows the empty state", async () => {
    answer({ completions: [], next: null });

    const { wrapper } = await mountHistory();

    expect(wrapper.text()).toContain(ro.history.empty);
    expect(wrapper.find('[data-testid="history-row"]').exists()).toBe(false);
  });

  describe("filters", () => {
    it("picking a room puts it in the URL and loads the first page with it, once (R1, R4)", async () => {
      answer(PAGE_1);
      const { wrapper, router } = await mountHistory();

      const replace = await change(router, () =>
        select(wrapper, "history-room").vm.$emit("update:modelValue", "k"),
      );

      expect(replace).toHaveBeenCalledOnce();
      expect(router.currentRoute.value.query).toEqual({ roomId: "k" });
      expect(firstPageRequests()).toEqual([[FIRST], [`${FIRST}?roomId=k`]]);
    });

    it("opened with a room in the URL, loads with it; picking a person replaces it (R2, R3, R4)", async () => {
      answer(PAGE_1);
      const { wrapper, router } = await mountHistory("ro", "/history?roomId=k");

      expect(firstPageRequests()).toEqual([[`${FIRST}?roomId=k`]]);
      expect(select(wrapper, "history-room").text()).toContain("Kitchen");

      await change(router, () =>
        select(wrapper, "history-person").vm.$emit("update:modelValue", "u1"),
      );

      expect(router.currentRoute.value.query).toEqual({ uid: "u1" });
      expect(select(wrapper, "history-room").props("modelValue")).toBeNull();
      expect(select(wrapper, "history-person").text()).toContain("Ana");
      expect(firstPageRequests().at(-1)).toEqual([`${FIRST}?uid=u1`]);
    });

    it("clearing the room select empties the URL and loads the whole history (R8)", async () => {
      answer(PAGE_1);
      const { wrapper, router } = await mountHistory("ro", "/history?roomId=k");

      await change(router, () =>
        select(wrapper, "history-room").vm.$emit("update:modelValue", null),
      );

      expect(router.currentRoute.value.query).toEqual({});
      expect(select(wrapper, "history-room").props("modelValue")).toBeNull();
      expect(firstPageRequests()).toEqual([[`${FIRST}?roomId=k`], [FIRST]]);
    });

    it("a filtered list asks for the later pages with the same filter (R5)", async () => {
      answer(PAGE_1);
      const { wrapper } = await mountHistory("ro", "/history?roomId=k");

      await reachEnd(wrapper);

      expect(pageRequests("roomId=k&")).toEqual([
        [`${FIRST}?roomId=k&after=cursor-1`],
      ]);
      expect(rowIds(wrapper)).toEqual(["a", "b", "c"]);
    });

    it("a chore filter shows a chip with the chore; closing it shows the whole history (R7)", async () => {
      answer(PAGE_1);
      const { wrapper, router } = await mountHistory(
        "en",
        "/history?choreId=a",
      );
      const chip = wrapper.get('[data-testid="history-chore-chip"]');

      expect(chip.text()).toContain("Chore: Chore a");
      await change(router, () =>
        wrapper
          .findComponent(VChip)
          .vm.$emit("click:close", new Event("click")),
      );

      expect(router.currentRoute.value.query).toEqual({});
      expect(firstPageRequests().at(-1)).toEqual([FIRST]);
      expect(wrapper.find('[data-testid="history-chore-chip"]').exists()).toBe(
        false,
      );
    });

    it("the chip's close button is labelled once, through Vuetify's translation (R10)", async () => {
      answer(PAGE_1);
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

      const { wrapper } = await mountHistory("ro", "/history?choreId=a", true);

      expect(wrapper.get(".v-chip__close").attributes("aria-label")).toBe(
        ro.history.filter.clearChore,
      );
      expect(warn).not.toHaveBeenCalled();
      warn.mockRestore();
    });

    it("a filter with no completions shows the filter's empty message (R9)", async () => {
      answer({ completions: [], next: null });

      const { wrapper } = await mountHistory("ro", "/history?uid=u2");

      expect(wrapper.text()).toContain(ro.history.filter.empty);
      expect(wrapper.text()).not.toContain(ro.history.empty);
    });
  });

  describe("a completion photo", () => {
    const PHOTO = {
      contentType: "image/jpeg",
      size: 1000,
      uploadedAt: "2026-12-02T10:05:00.000Z",
    };
    const WITH_PHOTO = {
      completions: [
        completion("a", "2026-12-02T10:00:00.000Z", { photo: PHOTO }),
        completion("b", "2026-12-01T10:00:00.000Z"),
      ],
      next: null,
    };
    const PHOTO_PATH = "/households/h1/chores/a/completions/a/photo";
    const thumb = (wrapper) => wrapper.get('[data-testid="photo-thumb"]');

    // jsdom has neither IntersectionObserver nor blob URLs: a fake observer keeps its callback,
    // so a test says when the row comes into view.
    let observers;
    class FakeObserver {
      constructor(callback) {
        this.callback = callback;
        this.targets = [];
        observers.push(this);
      }
      observe(target) {
        this.targets.push(target);
      }
      disconnect() {
        this.targets = [];
      }
    }
    async function intoView() {
      for (const observer of observers) {
        observer.callback(
          observer.targets.map((target) => ({ target, isIntersecting: true })),
        );
      }
      await flushPromises();
    }

    beforeEach(() => {
      observers = [];
      // Assigned, not stubbed: vi.unstubAllGlobals would also drop vitest.setup.js's stubs.
      window.IntersectionObserver = FakeObserver;
      URL.createObjectURL = vi.fn(() => "blob:photo-a");
      URL.revokeObjectURL = vi.fn();
      getBlob.mockResolvedValue(new Blob(["jpeg"], { type: "image/jpeg" }));
    });
    afterEach(() => {
      delete window.IntersectionObserver;
      delete URL.createObjectURL;
      delete URL.revokeObjectURL;
      document.body.innerHTML = "";
    });

    it("loads the thumbnail only once its row is in view, and a row without a photo asks for none (R5)", async () => {
      answer(WITH_PHOTO);
      const { wrapper } = await mountHistory();

      expect(wrapper.findAll('[data-testid="photo-thumb"]')).toHaveLength(1);
      expect(getBlob).not.toHaveBeenCalled();

      await intoView();

      expect(getBlob).toHaveBeenCalledExactlyOnceWith(PHOTO_PATH);
      expect(thumb(wrapper).get("img").attributes("src")).toBe("blob:photo-a");
    });

    it("opens the photo full size in a dialog with Close, in English (R6)", async () => {
      answer(WITH_PHOTO);
      const { wrapper } = await mountHistory("en");
      await intoView();

      expect(thumb(wrapper).attributes("aria-label")).toBe(
        "Show the photo: Chore a",
      );
      await thumb(wrapper).trigger("click");
      await flushPromises();

      const full = new DOMWrapper(
        document.body.querySelector('[data-testid="photo-full"]'),
      );
      expect(full.attributes("src")).toBe("blob:photo-a");
      expect(full.attributes("alt")).toBe("Photo for Chore a");
      expect(
        document.body.querySelector('[data-testid="photo-close"]').textContent,
      ).toContain("Close");
    });

    it("revokes the thumbnail's blob URL when the view unmounts (R10)", async () => {
      answer(WITH_PHOTO);
      const { wrapper } = await mountHistory();
      await intoView();

      wrapper.unmount();

      expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith(
        "blob:photo-a",
      );
    });

    describe("photo actions", () => {
      const FILE = new File(["jpeg"], "photo.jpg", { type: "image/jpeg" });
      const NEWER = { ...PHOTO, uploadedAt: "2026-12-03T08:00:00.000Z" };
      // Menu items, the dialog and the snackbar are teleported to <body>, outside the wrapper.
      const inBody = (selector) =>
        new DOMWrapper(document.body.querySelector(selector));
      const snackbarText = () =>
        inBody('[data-testid="history-snackbar"]').text();
      const actions = (wrapper) =>
        wrapper.findAll('[data-testid="photo-actions"]');
      const thumbs = (wrapper) =>
        wrapper.findAll('[data-testid="photo-thumb"]');

      // Opens the ⋮ menu of the index-th menu on the page; returns the test IDs of its items.
      async function openMenu(wrapper, index) {
        await actions(wrapper)[index].trigger("click");
        await flushPromises();
        // The filter selects' menus come first on the page; the row menus are the last ones.
        const menu = wrapper
          .findAllComponents(VMenu)
          .slice(-actions(wrapper).length)[index];
        return menu
          .findAllComponents(VListItem)
          .map((item) => item.attributes("data-testid"));
      }
      async function choose(testId) {
        await inBody(`[data-testid="${testId}"]`).trigger("click");
        await flushPromises();
      }

      it("shows the ⋮ on a done row and on a row with a photo, not on a skipped row without one (R1)", async () => {
        answer({
          completions: [
            completion("x", "2026-12-02T10:00:00.000Z"),
            completion("y", "2026-12-02T09:00:00.000Z", { status: "skipped" }),
            completion("z", "2026-12-02T08:00:00.000Z", {
              status: "skipped",
              photo: PHOTO,
            }),
          ],
          next: null,
        });
        const { wrapper } = await mountHistory();

        const rows = wrapper.findAll('[data-testid="history-row"]');
        expect(
          rows.map((row) => row.find('[data-testid="photo-actions"]').exists()),
        ).toEqual([true, false, true]);
      });

      it("offers Add photo without a photo, Replace and Remove with one, in English (R2, R8)", async () => {
        answer(WITH_PHOTO);
        const { wrapper } = await mountHistory("en");

        expect(actions(wrapper)[1].attributes("aria-label")).toBe(
          "Photo actions: Chore b",
        );
        expect(await openMenu(wrapper, 1)).toEqual(["photo-add"]);
        expect(await openMenu(wrapper, 0)).toEqual([
          "photo-replace",
          "photo-remove",
        ]);
      });

      it("Add photo uploads the picked file, shows the thumbnail and Photo added. (R3, R7)", async () => {
        answer(WITH_PHOTO);
        pickImage.mockResolvedValue(FILE);
        uploadPhoto.mockImplementation(async (_, done) => ({
          ...done,
          photo: NEWER,
        }));
        const { wrapper } = await mountHistory();

        await openMenu(wrapper, 1);
        await choose("photo-add");

        expect(uploadPhoto).toHaveBeenCalledExactlyOnceWith(
          "h1",
          WITH_PHOTO.completions[1],
          FILE,
        );
        await vi.waitFor(() =>
          expect(snackbarText()).toContain(roPhoto.photo.added),
        );
        expect(thumbs(wrapper)).toHaveLength(2);
        await intoView();
        expect(getBlob).toHaveBeenLastCalledWith(
          "/households/h1/chores/b/completions/b/photo",
        );
      });

      it("Replace loads the new photo and revokes the old URL (R4)", async () => {
        answer(WITH_PHOTO);
        URL.createObjectURL
          .mockReturnValueOnce("blob:1")
          .mockReturnValueOnce("blob:2");
        pickImage.mockResolvedValue(FILE);
        uploadPhoto.mockImplementation(async (_, done) => ({
          ...done,
          photo: NEWER,
        }));
        const { wrapper } = await mountHistory();
        await intoView();

        await openMenu(wrapper, 0);
        await choose("photo-replace");

        expect(getBlob).toHaveBeenCalledTimes(2);
        expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith("blob:1");
        expect(thumb(wrapper).get("img").attributes("src")).toBe("blob:2");
      });

      it("Remove asks first: Cancel sends nothing, a confirmed Remove deletes the photo (R5, R7, R8)", async () => {
        answer(WITH_PHOTO);
        del.mockResolvedValue(null);
        const { wrapper } = await mountHistory();

        await openMenu(wrapper, 0);
        await choose("photo-remove");
        await vi.waitFor(() =>
          expect(document.body.textContent).toContain(
            roPhoto.photo.removeTitle.replace("{title}", "Chore a"),
          ),
        );
        await choose("photo-remove-cancel");
        expect(del).not.toHaveBeenCalled();

        await openMenu(wrapper, 0);
        await choose("photo-remove");
        await choose("photo-remove-confirm");

        expect(del).toHaveBeenCalledExactlyOnceWith(PHOTO_PATH);
        expect(thumbs(wrapper)).toHaveLength(0);
        await vi.waitFor(() =>
          expect(snackbarText()).toContain(roPhoto.photo.removed),
        );
      });

      it("a failed Remove shows the error and the reason, and the thumbnail stays (R6)", async () => {
        answer(WITH_PHOTO);
        del.mockRejectedValue(new ApiError(500, "x"));
        const { wrapper } = await mountHistory();

        await openMenu(wrapper, 0);
        await choose("photo-remove");
        await choose("photo-remove-confirm");

        await vi.waitFor(() =>
          expect(snackbarText()).toContain(roPhoto.photo.error.remove),
        );
        expect(snackbarText()).toContain(roErrors.errors.server);
        expect(thumbs(wrapper)).toHaveLength(1);
      });

      it("a Remove that finds no photo (404) clears the thumbnail as removed", async () => {
        answer(WITH_PHOTO);
        del.mockRejectedValue(new ApiError(404, "Photo not found"));
        const { wrapper } = await mountHistory();

        await openMenu(wrapper, 0);
        await choose("photo-remove");
        await choose("photo-remove-confirm");

        expect(thumbs(wrapper)).toHaveLength(0);
        await vi.waitFor(() =>
          expect(snackbarText()).toContain(roPhoto.photo.removed),
        );
      });
    });
  });
});
