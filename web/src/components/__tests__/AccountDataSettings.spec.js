import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import { ApiError, getFile } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/account/en.json";
import ro from "@/i18n/locales/account/ro.json";
import enErrors from "@/i18n/locales/errors/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useAuthStore } from "@/stores/auth.js";
import AccountDataSettings from "../AccountDataSettings.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  getFile: vi.fn(),
}));

const text = en.account;

// The dialog is teleported to <body>, outside the wrapper.
const inBody = (selector) =>
  new DOMWrapper(document.body.querySelector(selector));

async function mountSection(locale = "en") {
  const empty = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/settings", name: "settings", component: empty },
      { path: "/sign-in", name: "sign-in", component: empty },
    ],
  });
  await router.push("/settings");
  const pinia = createPinia();
  const auth = useAuthStore(pinia);
  auth.user = { uid: "u1" };
  const deleteAccount = vi.spyOn(auth, "deleteAccount");
  const wrapper = mount(AccountDataSettings, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n(locale), createAppVuetify(), router, pinia],
    },
  });
  return { wrapper, router, deleteAccount };
}

async function openDialog(wrapper) {
  await wrapper.get('[data-testid="account-delete"]').trigger("click");
  await flushPromises();
}

async function confirmDelete() {
  await inBody('[data-testid="confirm-account-delete"]').trigger("click");
  await flushPromises();
}

describe("AccountDataSettings", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });
  enableAutoUnmount(afterEach);

  it.each([
    ["ro", ro.account],
    ["en", en.account],
  ])("shows the heading and both buttons in %s", async (locale, texts) => {
    const { wrapper } = await mountSection(locale);

    expect(wrapper.get("h2").text()).toBe(texts.title);
    expect(wrapper.get('[data-testid="export-download"]').text()).toBe(
      texts.export.download,
    );
    expect(wrapper.get('[data-testid="account-delete"]').text()).toBe(
      texts.delete.button,
    );
  });

  it("shows why a download failed and enables the button again", async () => {
    getFile.mockRejectedValue(new ApiError(500, "boom"));
    const { wrapper } = await mountSection();

    await wrapper.get('[data-testid="export-download"]').trigger("click");
    await flushPromises();

    expect(wrapper.get('[data-testid="export-error"]').text()).toBe(
      `${text.export.error} ${enErrors.errors.server}`,
    );
    const button = wrapper.get('[data-testid="export-download"]');
    expect(button.attributes("disabled")).toBeUndefined();
    expect(button.classes()).not.toContain("v-btn--loading");
  });

  it("the dialog says what the delete does and offers Cancel, Download and Delete account", async () => {
    const { wrapper } = await mountSection();

    await openDialog(wrapper);

    const rules = inBody('[data-testid="account-delete-rules"]').text();
    for (const rule of Object.values(text.delete.rules)) {
      expect(rules).toContain(rule);
    }
    const actions = document.body.querySelector(".v-card-actions").textContent;
    expect(actions).toContain(text.delete.cancel);
    expect(actions).toContain(text.export.download);
    expect(inBody('[data-testid="confirm-account-delete"]').text()).toBe(
      text.delete.confirm,
    );
  });

  it("keeps the dialog open with the reason when another Google account was chosen", async () => {
    const { wrapper, router, deleteAccount } = await mountSection();
    deleteAccount.mockRejectedValue({ code: "auth/user-mismatch" });

    await openDialog(wrapper);
    await confirmDelete();

    expect(inBody('[data-testid="account-delete-error"]').text()).toBe(
      `${text.delete.error} ${text.delete.mismatch}`,
    );
    const confirm = inBody('[data-testid="confirm-account-delete"]');
    expect(confirm.attributes("disabled")).toBeUndefined();
    expect(confirm.classes()).not.toContain("v-btn--loading");
    expect(router.currentRoute.value.name).toBe("settings");
  });

  it("goes to the sign-in page after the account is deleted", async () => {
    const { wrapper, router, deleteAccount } = await mountSection();
    deleteAccount.mockResolvedValue();

    await openDialog(wrapper);
    await confirmDelete();

    expect(deleteAccount).toHaveBeenCalledOnce();
    // The open dialog's back-button guard (Vuetify) resolves the navigation in a setTimeout.
    await vi.waitFor(() =>
      expect(router.currentRoute.value.name).toBe("sign-in"),
    );
  });
});
