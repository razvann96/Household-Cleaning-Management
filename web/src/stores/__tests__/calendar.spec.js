import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, get } from "@/api/http.js";
import { useCalendarStore } from "../calendar.js";
import { useHouseholdStore } from "../household.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
}));

const answerFor = (from, to) => ({ from, to, today: from, due: [], done: [] });

describe("calendar store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
    useHouseholdStore().householdIds = ["h1"];
  });

  it("load requests the range and keeps the answer (T5)", async () => {
    get.mockResolvedValue(answerFor("2026-11-30", "2027-01-03"));
    const store = useCalendarStore();

    await store.load("2026-11-30", "2027-01-03");

    expect(get).toHaveBeenCalledWith(
      "/households/h1/calendar?from=2026-11-30&to=2027-01-03",
    );
    expect(store.state).toBe("loaded");
    expect(store.answer.from).toBe("2026-11-30");
  });

  it("an older answer that arrives last is dropped (T5, R7)", async () => {
    let answerFirst;
    get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          answerFirst = () => resolve(answerFor("2026-11-30", "2027-01-03"));
        }),
    );
    get.mockResolvedValueOnce(answerFor("2026-12-28", "2027-01-31"));
    const store = useCalendarStore();

    const first = store.load("2026-11-30", "2027-01-03");
    await store.load("2026-12-28", "2027-01-31");
    answerFirst();
    await first;

    expect(store.answer.from).toBe("2026-12-28");
    expect(store.state).toBe("loaded");
  });

  it("a failed load sets the error state with the status (T5)", async () => {
    get.mockRejectedValue(new ApiError(400, "Invalid range"));
    const store = useCalendarStore();

    await store.load("2026-11-30", "2027-01-03");

    expect(store.state).toBe("error");
    expect(store.errorStatus).toBe(400);
  });
});
