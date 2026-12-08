import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import { formatDay } from "@/planActions.js";
import roErrors from "@/i18n/locales/errors/ro.json";
import roPages from "@/i18n/locales/pages/ro.json";
import ro from "@/i18n/locales/history/ro.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useHouseholdStore } from "@/stores/household.js";
import HistoryView from "../HistoryView.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const FIRST = "/households/h1/completions";
const HOUSEHOLD = { id: "h1", timezone: "Europe/Bucharest" };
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

// The first page and the household; `more` answers the later pages.
function answer(first, more = async () => PAGE_2) {
  get.mockImplementation(async (path) => {
    if (path === FIRST) {
      return first;
    }
    return path.startsWith(`${FIRST}?after=`) ? more(path) : HOUSEHOLD;
  });
}

async function mountHistory() {
  const pinia = createPinia();
  useHouseholdStore(pinia).householdIds = ["h1"];
  const wrapper = mount(HistoryView, {
    global: { plugins: [createAppI18n("ro"), createAppVuetify(), pinia] },
  });
  await flushPromises();
  return wrapper;
}

// jsdom has no IntersectionObserver: the end sentinel reports that it is visible, as the browser
// would when the user scrolls near the end; VInfiniteScroll then emits `load` with its own `done`.
async function reachEnd(wrapper) {
  wrapper
    .findComponent({ name: "VInfiniteScrollIntersect" })
    .vm.$emit("intersect", "end", true);
  await flushPromises();
}

const pageRequests = () =>
  get.mock.calls.filter(([path]) => path.startsWith(`${FIRST}?after=`));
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

    const wrapper = await mountHistory();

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
    const wrapper = await mountHistory();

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
    const wrapper = await mountHistory();

    await reachEnd(wrapper);

    expect(pageRequests()).toHaveLength(0);
    expect(wrapper.find('[data-testid="history-end"]').exists()).toBe(true);
  });

  it("a failed first page shows the reason, and Retry loads again (R12)", async () => {
    get.mockRejectedValue(new ApiError(0, "Network error"));
    const wrapper = await mountHistory();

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
    const wrapper = await mountHistory();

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

    const wrapper = await mountHistory();

    expect(wrapper.text()).toContain(ro.history.empty);
    expect(wrapper.find('[data-testid="history-row"]').exists()).toBe(false);
  });
});
