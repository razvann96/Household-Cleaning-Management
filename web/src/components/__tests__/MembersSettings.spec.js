import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, del, get, patch } from "@/api/http.js";
import { exitHousehold, exitRemoved } from "@/householdExit.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/members/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useAuthStore } from "@/stores/auth.js";
import { useChoresStore } from "@/stores/chores.js";
import { useHouseholdStore } from "@/stores/household.js";
import MembersSettings from "../MembersSettings.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  patch: vi.fn(),
  del: vi.fn(),
}));
vi.mock("@/householdExit.js", () => ({
  exitHousehold: vi.fn(),
  exitRemoved: vi.fn(),
}));

const text = en.members;
const OWNER_AND_MEMBER = {
  u1: { name: "Ana", role: "owner" },
  u2: { name: "Dan", role: "member" },
};

// The dialog is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function mountAs(uid, members = OWNER_AND_MEMBER) {
  get.mockImplementation((path) =>
    Promise.resolve(path === "/households/h1" ? { members } : []),
  );
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: empty }],
  });
  const pinia = createPinia();
  useAuthStore(pinia).user = { uid };
  useHouseholdStore(pinia).householdIds = ["h1"];
  const wrapper = mount(MembersSettings, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return { wrapper, pinia };
}

async function confirmAction(wrapper, testId) {
  await wrapper.get(`[data-testid="${testId}"]`).trigger("click");
  await flushPromises();
  await inBody('[data-testid="confirm-member-action"]').trigger("click");
  await flushPromises();
}

const row = (wrapper, uid) => wrapper.find(`[data-testid="member-${uid}"]`);

describe("MembersSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  enableAutoUnmount(afterEach);

  it("lists both members with Owner and You; only the owner gets row actions", async () => {
    const { wrapper } = await mountAs("u1");

    const ana = row(wrapper, "u1");
    expect(ana.text()).toContain("Ana");
    expect(ana.get('[data-testid="member-role"]').text()).toBe(text.role.owner);
    expect(ana.find('[data-testid="member-you"]').exists()).toBe(true);
    expect(ana.find('[data-testid="remove-u1"]').exists()).toBe(false);
    expect(row(wrapper, "u2").find('[data-testid="member-you"]').exists()).toBe(
      false,
    );
    expect(wrapper.find('[data-testid="remove-u2"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="transfer-u2"]').exists()).toBe(true);
    wrapper.unmount();
    document.body.innerHTML = "";

    const { wrapper: member } = await mountAs("u2");

    expect(row(member, "u2").find('[data-testid="member-you"]').exists()).toBe(
      true,
    );
    expect(member.find('[data-testid^="remove-"]').exists()).toBe(false);
    expect(member.find('[data-testid^="transfer-"]').exists()).toBe(false);
  });

  it("removes a member after the confirmation; a failure shows the reason and keeps the row", async () => {
    const { wrapper, pinia } = await mountAs("u1", {
      ...OWNER_AND_MEMBER,
      u3: { name: "Ion", role: "member" },
    });
    const chores = useChoresStore(pinia);
    chores.state = "loaded";
    del.mockResolvedValue(null);

    await confirmAction(wrapper, "remove-u2");

    expect(del).toHaveBeenCalledWith("/households/h1/members/u2");
    expect(row(wrapper, "u2").exists()).toBe(false);
    expect(chores.state).toBe("idle");

    del.mockRejectedValue(new ApiError(404, "Member not found"));

    await confirmAction(wrapper, "remove-u3");

    expect(inBody('[data-testid="member-action-error"]').text()).toBe(
      `${text.remove.error} ${enErrors.errors.notFound}`,
    );
    expect(row(wrapper, "u3").exists()).toBe(true);
  });

  it("hands over ownership: Dan shows as Owner and Ana's row actions disappear", async () => {
    patch.mockResolvedValue({
      id: "h1",
      members: {
        u1: { name: "Ana", role: "member" },
        u2: { name: "Dan", role: "owner" },
      },
    });
    const { wrapper } = await mountAs("u1");

    await confirmAction(wrapper, "transfer-u2");

    expect(patch).toHaveBeenCalledWith("/households/h1", { ownerId: "u2" });
    expect(row(wrapper, "u2").get('[data-testid="member-role"]').text()).toBe(
      text.role.owner,
    );
    expect(row(wrapper, "u1").get('[data-testid="member-role"]').text()).toBe(
      text.role.member,
    );
    expect(wrapper.find('[data-testid^="remove-"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid^="transfer-"]').exists()).toBe(false);
  });

  it("leaves with the own uid, then exits the household", async () => {
    del.mockResolvedValue(null);
    const { wrapper } = await mountAs("u2");

    await wrapper.get('[data-testid="leave"]').trigger("click");
    await flushPromises();
    expect(inBody('[data-testid="member-action-message"]').text()).toBe(
      text.leave.message,
    );
    await inBody('[data-testid="confirm-member-action"]').trigger("click");
    await flushPromises();

    expect(del).toHaveBeenCalledWith("/households/h1/members/u2");
    expect(exitHousehold).toHaveBeenCalledWith(expect.anything(), "h1");
  });

  it.each([
    [403, "Not a member of this household"],
    [404, "Member not found"],
  ])(
    "on a Leave answering %i, closes without an error and joins the removal exit",
    async (status, error) => {
      del.mockRejectedValue(new ApiError(status, error));
      const { wrapper } = await mountAs("u2");

      await confirmAction(wrapper, "leave");

      expect(
        document.body.querySelector('[data-testid="member-action-error"]'),
      ).toBeNull();
      expect(exitRemoved).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        "h1",
      );
      expect(exitHousehold).not.toHaveBeenCalled();
      expect(inBody('[data-testid="confirm-member-action"]').isVisible()).toBe(
        false,
      );
    },
  );

  it("on a Leave that fails otherwise, shows the reason and stays in the household", async () => {
    del.mockRejectedValue(new ApiError(500, "Internal error"));
    const { wrapper } = await mountAs("u2");

    await confirmAction(wrapper, "leave");

    expect(inBody('[data-testid="member-action-error"]').text()).toBe(
      `${text.leave.error} ${enErrors.errors.server}`,
    );
    expect(inBody('[data-testid="confirm-member-action"]').isVisible()).toBe(
      true,
    );
    expect(exitHousehold).not.toHaveBeenCalled();
    expect(exitRemoved).not.toHaveBeenCalled();
  });

  it("names the heir to an owner with one other member, else the longest-standing member", async () => {
    const { wrapper } = await mountAs("u1");

    await wrapper.get('[data-testid="leave"]').trigger("click");
    await flushPromises();

    expect(inBody('[data-testid="member-action-message"]').text()).toBe(
      text.leave.ownerNamed.replace("{name}", "Dan"),
    );
    wrapper.unmount();
    document.body.innerHTML = "";

    const { wrapper: three } = await mountAs("u1", {
      ...OWNER_AND_MEMBER,
      u3: { name: "Ion", role: "member" },
    });
    await three.get('[data-testid="leave"]').trigger("click");
    await flushPromises();

    expect(inBody('[data-testid="member-action-message"]').text()).toBe(
      text.leave.ownerLongest,
    );
  });

  it("disables Leave with a note for a sole member", async () => {
    const { wrapper } = await mountAs("u1", {
      u1: { name: "Ana", role: "owner" },
    });

    expect(
      wrapper.get('[data-testid="leave"]').attributes("disabled"),
    ).toBeDefined();
    expect(wrapper.get('[data-testid="leave-sole-note"]').text()).toBe(
      text.leave.soleNote,
    );
  });
});
