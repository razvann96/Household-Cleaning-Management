import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, patch } from "@/api/http.js";
import { useAuthStore } from "../auth.js";
import { useChoresStore } from "../chores.js";
import { useHouseholdStore } from "../household.js";
import { useMembersStore } from "../members.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}));

const MEMBERS = {
  u3: { name: "Ion", role: "member" },
  u2: { name: "Dan", role: "member" },
  u1: { name: "Ana", role: "owner" },
};

function signInAs(uid, { householdIds = ["h1"] } = {}) {
  useAuthStore().user = { uid };
  useHouseholdStore().householdIds = householdIds;
  get.mockImplementation((path) =>
    Promise.resolve(path === "/households/h1" ? { members: MEMBERS } : []),
  );
  return useMembersStore();
}

const uids = (store) => store.members.map((member) => member.uid);

describe("members store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("lists the members owner first, then by name, and sends nothing without a household", async () => {
    const store = signInAs("u2");

    await store.load();

    expect(get).toHaveBeenCalledWith("/households/h1");
    expect(store.state).toBe("loaded");
    expect(store.members).toEqual([
      { uid: "u1", name: "Ana", role: "owner" },
      { uid: "u2", name: "Dan", role: "member" },
      { uid: "u3", name: "Ion", role: "member" },
    ]);
    expect(store.isOwner).toBe(false);

    setActivePinia(createPinia());
    get.mockClear();
    const nobody = signInAs("u1", { householdIds: [] });

    await nobody.load();

    expect(get).not.toHaveBeenCalled();
    expect(nobody.state).toBe("idle");
  });

  it("removes a member with an encoded uid and resets the chores; a rejected request keeps the list", async () => {
    const store = signInAs("u1");
    await store.load();
    const chores = useChoresStore();
    chores.state = "loaded";
    del.mockResolvedValue(null);

    await store.remove("u2");

    expect(del).toHaveBeenCalledWith("/households/h1/members/u2");
    expect(uids(store)).toEqual(["u1", "u3"]);
    expect(chores.state).toBe("idle");

    await store.remove("a/b?c").catch(() => {});
    expect(del).toHaveBeenLastCalledWith("/households/h1/members/a%2Fb%3Fc");

    del.mockRejectedValue(new ApiError(404, "Member not found"));

    await expect(store.remove("u3")).rejects.toMatchObject({ status: 404 });
    expect(uids(store)).toEqual(["u1", "u3"]);
  });

  it("transfers the ownership, takes the answered roles and reloads invites and households", async () => {
    const store = signInAs("u1", { householdIds: ["h0", "h1"] });
    await store.load();
    patch.mockResolvedValue({
      id: "h1",
      members: {
        u1: { name: "Ana", role: "member" },
        u2: { name: "Dan", role: "owner" },
        u3: { name: "Ion", role: "member" },
      },
    });
    get.mockClear();

    await store.transfer("u2");

    expect(patch).toHaveBeenCalledWith("/households/h1", { ownerId: "u2" });
    expect(uids(store)).toEqual(["u2", "u1", "u3"]);
    expect(store.isOwner).toBe(false);
    expect(get).toHaveBeenCalledWith("/households/h1"); // invites
    expect(get).toHaveBeenCalledWith("/households"); // switcher
  });
});
