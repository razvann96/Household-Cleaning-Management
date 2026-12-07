import { flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, post } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";
import { usePlanStore } from "../plan.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

const PLAN_PATH = "/households/h1/plan/today";
const chore = (id) => ({ id, title: id, minutes: 10 });
const planOf = (chores, later = []) => ({
  day: "2026-12-07",
  budget: 30,
  used: 0,
  left: 30,
  chores,
  later,
});

// A promise the test settles by hand, to answer requests in any order.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const ids = (store) => store.plan.chores.map((c) => c.id);

describe("plan store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  it("loads today's plan, and keeps the status of a failed load", async () => {
    const store = usePlanStore();
    get.mockResolvedValue(planOf([chore("c1")]));

    await store.load();

    expect(get).toHaveBeenCalledExactlyOnceWith(PLAN_PATH);
    expect(store.state).toBe("loaded");
    expect(ids(store)).toEqual(["c1"]);

    get.mockRejectedValue(new ApiError(500, "boom"));
    await store.load();

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBe(500);
  });

  it("fails without a request when there is no current household", async () => {
    useHouseholdStore().householdIds = [];
    const store = usePlanStore();

    await store.load();

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it("sends no second POST for a chore whose POST is running, and resolves the second tap with null", async () => {
    const store = usePlanStore();
    get.mockResolvedValue(planOf([chore("c1")]));
    await store.load();
    const answer = deferred();
    post.mockReturnValue(answer.promise);

    const first = store.complete(chore("c1"));
    const second = await store.complete(chore("c1"));

    expect(second).toBeNull();
    expect(post).toHaveBeenCalledOnce();
    expect(store.isPending("c1")).toBe(true);
    answer.resolve({ completion: { id: "c1--2026-12-07" } });
    await first;
    expect(store.isPending("c1")).toBe(false);
  });

  it("keeps the newer plan when an older refresh answers last", async () => {
    const store = usePlanStore();
    get.mockResolvedValue(planOf([chore("c1"), chore("c2"), chore("c3")]));
    await store.load();
    const older = deferred();
    const newer = deferred();
    get.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    post.mockImplementation(async (path) => ({
      completion: { id: `${path.split("/")[4]}--2026-12-07` },
    }));

    await store.complete(chore("c1")); // starts the older refresh
    await store.complete(chore("c2")); // starts the newer one
    newer.resolve(planOf([chore("c3")]));
    await flushPromises();
    older.resolve(planOf([chore("c2"), chore("c3")]));
    await flushPromises();

    expect(ids(store)).toEqual(["c3"]);
  });

  it("keeps a chore with a running POST in the plan through another chore's refresh and through its own failure", async () => {
    const store = usePlanStore();
    get.mockResolvedValue(planOf([chore("c1"), chore("c2")]));
    await store.load();
    const c2Answer = deferred();
    post.mockImplementation((path) =>
      path.includes("/c1/")
        ? Promise.resolve({ completion: { id: "c1--2026-12-07" } })
        : c2Answer.promise,
    );
    get.mockResolvedValue(planOf([chore("c2")])); // c1's refresh: c2 not done yet

    const c2 = store.complete(chore("c2"));
    await store.complete(chore("c1"));
    await flushPromises();

    expect(ids(store)).toEqual(["c2"]);
    expect(store.isPending("c2")).toBe(true);

    c2Answer.reject(new ApiError(500, "boom"));
    await expect(c2).rejects.toThrow("boom");

    expect(ids(store)).toEqual(["c2"]);
    expect(store.isPending("c2")).toBe(false);
  });

  describe("a room", () => {
    const ROOM_PATH = "/households/h1/rooms/k/completions";
    const completionOf = (id, status = "done") => ({
      id: `${id}--2026-12-07`,
      chore: { id },
      room: { id: "k" },
      status,
    });
    const deletePath = (id) =>
      `/households/h1/chores/${id}/completions/${id}--2026-12-07`;

    it("posts the room's body, drops the answered chores and fetches the plan again; a second call while it runs sends nothing", async () => {
      const store = usePlanStore();
      get.mockResolvedValue(planOf([chore("c1"), chore("c2"), chore("c3")]));
      await store.load();
      const answer = deferred();
      post.mockReturnValue(answer.promise);
      get.mockResolvedValue(planOf([chore("c3")]));
      const body = {
        chores: [
          { id: "c1", status: "done" },
          { id: "c2", status: "skipped" },
        ],
        minutes: 45,
      };

      const first = store.completeRoom("k", body);
      const second = await store.completeRoom("k", body);

      expect(second).toBeNull();
      expect(store.roomPending).toBe(true);
      expect(post).toHaveBeenCalledExactlyOnceWith(ROOM_PATH, body);
      answer.resolve({
        completions: [completionOf("c1"), completionOf("c2", "skipped")],
        chores: [],
        skipped: [],
      });
      await first;

      expect(store.roomPending).toBe(false);
      expect(ids(store)).toEqual(["c3"]);
      expect(get).toHaveBeenCalledTimes(2);
    });

    it("undoes every completion one by one: a 404 counts as undone, a failure does not stop the rest, one refresh, then one rejection", async () => {
      const store = usePlanStore();
      get.mockResolvedValue(planOf([]));
      await store.load();
      del
        .mockRejectedValueOnce(new ApiError(404, "Completion not found"))
        .mockRejectedValueOnce(new ApiError(500, "boom"))
        .mockResolvedValueOnce(null);

      await expect(
        store.undoAll(["c1", "c2", "c3"].map((id) => completionOf(id))),
      ).rejects.toThrow("could not be undone");

      expect(del.mock.calls).toEqual([
        [deletePath("c1")],
        [deletePath("c2")],
        [deletePath("c3")],
      ]);
      expect(get).toHaveBeenCalledTimes(2);
    });
  });
});
