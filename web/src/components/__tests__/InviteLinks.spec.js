import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import QRCode from "qrcode";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, del, get, post } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/invites/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import InviteLinks from "../InviteLinks.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  get: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
}));

// jsdom has no canvas, so the real library would reject.
vi.mock("qrcode", () => ({ default: { toDataURL: vi.fn() } }));

const QR_URL = "data:image/png;base64,QR";
const text = en.invites.settings;
const MEMBERS = {
  u1: { name: "Ana", role: "owner" },
  u2: { name: "Dan", role: "member" },
};
const INVITES = [
  {
    id: "i2",
    createdBy: { uid: "u1", name: "Ana" },
    expiresAt: "2026-12-16T10:00:00.000Z",
  },
  {
    id: "i1",
    createdBy: { uid: "u2", name: "Dan" },
    expiresAt: "2026-12-15T10:00:00.000Z",
  },
];
// The same format as the component, so the expectation does not depend on the machine's zone.
const formatDate = (iso) =>
  new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));

// The dialog is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

// A minimal router with the join route, which the shown link is built from.
async function mountAs(uid) {
  get.mockImplementation((path) =>
    Promise.resolve(path === "/households/h1" ? { members: MEMBERS } : INVITES),
  );
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: empty },
      { path: "/join/:token", name: "join", component: empty },
    ],
  });
  const pinia = createPinia();
  useAuthStore(pinia).user = { uid };
  useHouseholdStore(pinia).householdIds = ["h1"];
  const wrapper = mount(InviteLinks, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en"), createAppVuetify(), router, pinia],
    },
  });
  await flushPromises();
  return wrapper;
}

const rowTexts = (wrapper) =>
  wrapper.findAll('[data-testid="invite-row"]').map((row) => row.text());

describe("InviteLinks", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    QRCode.toDataURL.mockResolvedValue(QR_URL);
  });
  afterEach(() => {
    document.body.innerHTML = "";
    delete navigator.share;
    delete navigator.clipboard;
  });
  enableAutoUnmount(afterEach);

  it("lists the owner's links newest first with creator and expiry; a member sees only the note", async () => {
    const owner = await mountAs("u1");

    const rows = rowTexts(owner);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain("Created by Ana");
    expect(rows[0]).toContain(`Expires ${formatDate(INVITES[0].expiresAt)}`);
    expect(rows[1]).toContain("Created by Dan");
    expect(owner.find('[data-testid="create-invite"]').exists()).toBe(true);
    owner.unmount();
    document.body.innerHTML = "";
    get.mockClear();

    const member = await mountAs("u2");

    expect(member.get('[data-testid="invites-member-note"]').text()).toBe(
      text.memberNote,
    );
    expect(member.find('[data-testid="invites-list"]').exists()).toBe(false);
    expect(member.find('[data-testid="create-invite"]').exists()).toBe(false);
    expect(get).not.toHaveBeenCalledWith("/households/h1/invites");
  });

  it("shows a created link once, copies it and shares it where the share sheet exists", async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const url = `${window.location.origin}/join/secret`;
    post.mockResolvedValue({
      id: "i3",
      token: "secret",
      expiresAt: "2026-12-17T10:00:00.000Z",
    });

    const wrapper = await mountAs("u1");
    await wrapper.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();

    expect(
      wrapper.get('[data-testid="new-invite-url"] input').element.value,
    ).toBe(url);
    expect(rowTexts(wrapper)).toHaveLength(3);
    expect(wrapper.find('[data-testid="share-invite"]').exists()).toBe(false);

    await wrapper.get('[data-testid="copy-invite"]').trigger("click");
    await flushPromises();

    expect(writeText).toHaveBeenCalledWith(url);
    expect(wrapper.get('[data-testid="invite-message"]').text()).toBe(
      text.copied,
    );

    wrapper.unmount();
    document.body.innerHTML = "";
    const share = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "share", {
      value: share,
      configurable: true,
    });
    const again = await mountAs("u1");
    await again.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();
    await again.get('[data-testid="share-invite"]').trigger("click");
    await flushPromises();

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url }));
  });

  it("shows the cap message when a create is answered 409, and keeps the list", async () => {
    post.mockRejectedValue(new ApiError(409, "Too many active invites"));

    const wrapper = await mountAs("u1");
    await wrapper.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();

    expect(wrapper.get('[data-testid="create-invite-error"]').text()).toBe(
      text.limit,
    );
    expect(rowTexts(wrapper)).toHaveLength(2);
    expect(wrapper.find('[data-testid="new-invite"]').exists()).toBe(false);
  });

  it("revokes a link after the confirmation and removes its row", async () => {
    del.mockResolvedValue(null);

    const wrapper = await mountAs("u1");
    await wrapper.findAll('[data-testid="revoke-invite"]')[0].trigger("click");
    await flushPromises();

    expect(del).not.toHaveBeenCalled();

    await inBody('[data-testid="confirm-revoke"]').trigger("click");
    await flushPromises();

    expect(del).toHaveBeenCalledWith("/households/h1/invites/i2");
    expect(rowTexts(wrapper)).toHaveLength(1);
    expect(rowTexts(wrapper)[0]).toContain("Created by Dan");
  });

  it("shows a QR code of each new link and downloads it", async () => {
    post
      .mockResolvedValueOnce({
        id: "i3",
        token: "one",
        expiresAt: "2026-12-17T10:00:00.000Z",
      })
      .mockResolvedValueOnce({
        id: "i4",
        token: "two",
        expiresAt: "2026-12-18T10:00:00.000Z",
      });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    const wrapper = await mountAs("u1");
    await wrapper.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();

    expect(QRCode.toDataURL).toHaveBeenCalledWith(
      `${window.location.origin}/join/one`,
      expect.objectContaining({
        errorCorrectionLevel: "M",
        margin: 4,
        color: { dark: "#000000", light: "#FFFFFF" },
      }),
    );
    const img = wrapper.get('[data-testid="invite-qr"]');
    expect(img.attributes("src")).toBe(QR_URL);
    expect(img.attributes("alt")).toBe(text.qrAlt);

    await wrapper.get('[data-testid="download-qr"]').trigger("click");

    expect(click).toHaveBeenCalledOnce();
    const anchor = click.mock.contexts[0];
    expect(anchor.download).toBe("invite-qr.png");
    expect(anchor.href).toBe(QR_URL);

    await wrapper.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();

    expect(QRCode.toDataURL).toHaveBeenLastCalledWith(
      `${window.location.origin}/join/two`,
      expect.any(Object),
    );
    click.mockRestore();
  });

  it("keeps the link usable and shows an error when the QR code fails", async () => {
    QRCode.toDataURL.mockRejectedValue(new Error("boom"));
    post.mockResolvedValue({
      id: "i3",
      token: "secret",
      expiresAt: "2026-12-17T10:00:00.000Z",
    });

    const wrapper = await mountAs("u1");
    await wrapper.get('[data-testid="create-invite"]').trigger("click");
    await flushPromises();

    const error = wrapper.get('[data-testid="invite-qr-error"]');
    expect(error.text()).toBe(text.qrError);
    expect(error.attributes("role")).toBe("alert");
    expect(wrapper.find('[data-testid="invite-qr"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="download-qr"]').exists()).toBe(false);
    expect(
      wrapper.get('[data-testid="new-invite-url"] input').element.value,
    ).toBe(`${window.location.origin}/join/secret`);
    expect(
      wrapper.get('[data-testid="copy-invite"]').attributes("disabled"),
    ).toBeUndefined();
  });
});
