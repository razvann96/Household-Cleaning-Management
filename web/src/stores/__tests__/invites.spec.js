import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, del, get, post } from "@/api/http.js";
import { useAuthStore } from "../auth.js";
import { useHouseholdStore } from "../household.js";
import { useInvitesStore } from "../invites.js";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

const MEMBERS = {
  u1: { name: "Ana", role: "owner" },
  u2: { name: "Dan", role: "member" },
};
const INVITES = [
  {
    id: "i2",
    createdBy: { uid: "u1", name: "Ana" },
    createdAt: "2026-12-09T10:00:00.000Z",
    expiresAt: "2026-12-16T10:00:00.000Z",
  },
  {
    id: "i1",
    createdBy: { uid: "u1", name: "Ana" },
    createdAt: "2026-12-08T10:00:00.000Z",
    expiresAt: "2026-12-15T10:00:00.000Z",
  },
];

// Answers the household and list requests as the API does for the given user.
function signInAs(uid, { householdIds = ["h1"] } = {}) {
  useAuthStore().user = { uid };
  useHouseholdStore().householdIds = householdIds;
  get.mockImplementation((path) =>
    Promise.resolve(path === "/households/h1" ? { members: MEMBERS } : INVITES),
  );
  return useInvitesStore();
}

describe("invites store", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    setActivePinia(createPinia());
  });

  it("loads the links for the owner, only the household for a member, and nothing without a household", async () => {
    const owner = signInAs("u1");

    await owner.load();

    expect(get.mock.calls).toEqual([
      ["/households/h1"],
      ["/households/h1/invites"],
    ]);
    expect(owner.state).toBe("loaded");
    expect(owner.isOwner).toBe(true);
    expect(owner.invites).toEqual(INVITES);

    setActivePinia(createPinia());
    get.mockClear();
    const member = signInAs("u2");

    await member.load();

    expect(get.mock.calls).toEqual([["/households/h1"]]);
    expect(member.isOwner).toBe(false);
    expect(member.invites).toEqual([]);

    setActivePinia(createPinia());
    get.mockClear();
    const nobody = signInAs("u1", { householdIds: [] });

    await nobody.load();

    expect(get).not.toHaveBeenCalled();
    expect(nobody.state).toBe("idle");
  });

  it("puts a created link first with the owner's name; a rejected create keeps the list", async () => {
    const store = signInAs("u1");
    await store.load();
    post.mockResolvedValue({
      id: "i3",
      token: "secret",
      expiresAt: "2026-12-17T10:00:00.000Z",
    });

    const created = await store.create();

    expect(post).toHaveBeenCalledWith("/households/h1/invites");
    expect(created).toEqual({
      id: "i3",
      token: "secret",
      expiresAt: "2026-12-17T10:00:00.000Z",
    });
    expect(store.invites.map((invite) => invite.id)).toEqual([
      "i3",
      "i2",
      "i1",
    ]);
    expect(store.invites[0].createdBy).toEqual({ uid: "u1", name: "Ana" });

    post.mockRejectedValue(new ApiError(409, "Too many active invites"));

    await expect(store.create()).rejects.toMatchObject({ status: 409 });
    expect(store.invites).toHaveLength(3);
  });

  it("removes a revoked link, also when it is already gone (404)", async () => {
    const store = signInAs("u1");
    await store.load();
    del.mockResolvedValue(null);

    await store.revoke("i2");

    expect(del).toHaveBeenCalledWith("/households/h1/invites/i2");
    expect(store.invites.map((invite) => invite.id)).toEqual(["i1"]);

    del.mockRejectedValue(new ApiError(404, "Not found"));

    await store.revoke("i1");

    expect(store.invites).toEqual([]);
  });
});
