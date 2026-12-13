import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { useHouseholdStore } from "../household.js";
import { filterOf, useHistoryStore } from "../history.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const completion = (id, doneAt) => ({ id, doneAt });
const FIRST = "/households/h1/completions";

// The first page and the household, as load() requests them.
function answerLoad(page) {
  get.mockImplementation(async (path) =>
    path === FIRST ? page : { timezone: "Europe/Bucharest" },
  );
}

describe("history store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  it("load sets the completions, the cursor and the zone; loadMore sends the encoded cursor and appends", async () => {
    answerLoad({
      completions: [completion("a", "2026-12-02T10:00:00.000Z")],
      next: "a/b=", // not a real cursor: shows that it is encoded
    });
    const store = useHistoryStore();

    await store.load();

    expect(store.state).toBe("loaded");
    expect(store.next).toBe("a/b=");
    expect(store.timezone).toBe("Europe/Bucharest");

    get.mockResolvedValue({
      completions: [completion("b", "2026-12-01T10:00:00.000Z")],
      next: null,
    });
    await store.loadMore();

    expect(get).toHaveBeenLastCalledWith(`${FIRST}?after=a%2Fb%3D`);
    expect(store.completions.map(({ id }) => id)).toEqual(["a", "b"]);
    expect(store.next).toBeNull();
  });

  it("a failed loadMore rejects and keeps the rows and the cursor (R12)", async () => {
    answerLoad({
      completions: [completion("a", "2026-12-02T10:00:00Z")],
      next: "c1",
    });
    const store = useHistoryStore();
    await store.load();
    const failure = new ApiError(500, "Internal server error");
    get.mockRejectedValue(failure);

    await expect(store.loadMore()).rejects.toBe(failure);

    expect(store.completions.map(({ id }) => id)).toEqual(["a"]);
    expect(store.next).toBe("c1");
    expect(store.state).toBe("loaded");
  });

  it("a failed load sets the error state with the status", async () => {
    get.mockRejectedValue(new ApiError(403, "Not a member"));
    const store = useHistoryStore();

    await store.load();

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBe(403);
  });

  it("days groups the completions by the day in the household's zone", async () => {
    answerLoad({
      completions: [
        completion("late", "2026-12-01T23:30:00.000Z"), // 01:30 on 2 December in Bucharest
        completion("noon", "2026-12-01T10:00:00.000Z"),
        completion("early", "2026-12-01T06:00:00.000Z"),
      ],
      next: null,
    });
    const store = useHistoryStore();

    await store.load();

    expect(
      store.days.map(({ day, completions }) => [
        day,
        completions.map(({ id }) => id),
      ]),
    ).toEqual([
      ["2026-12-02", ["late"]],
      ["2026-12-01", ["noon", "early"]],
    ]);
  });

  it("a filter goes, encoded, with the first page and with every later page (R2, R5)", async () => {
    get.mockImplementation(async (path) =>
      path.startsWith(FIRST)
        ? {
            completions: [completion("a", "2026-12-02T10:00:00Z")],
            next: "c/1",
          }
        : { timezone: "Europe/Bucharest" },
    );
    const store = useHistoryStore();

    await store.load({ key: "uid", value: "u 1" });

    expect(get).toHaveBeenCalledWith(`${FIRST}?uid=u%201`);
    expect(store.filter).toEqual({ key: "uid", value: "u 1" });

    await store.loadMore();

    expect(get).toHaveBeenLastCalledWith(`${FIRST}?uid=u%201&after=c%2F1`);
  });

  it("filterOf keeps the first filter key and ignores empty and repeated values (R3)", () => {
    expect(filterOf({ choreId: "c", roomId: "k" })).toEqual({
      key: "roomId",
      value: "k",
    });
    expect(filterOf({ uid: ["a", "b"], choreId: "c" })).toEqual({
      key: "choreId",
      value: "c",
    });
    expect(filterOf({ roomId: "" })).toBeNull();
  });
});
