import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, patch } from "@/api/http.js";
import { createAppI18n } from "@/i18n";
import enErrors from "@/i18n/locales/errors/en.json";
import en from "@/i18n/locales/pages/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import { useHouseholdStore } from "@/stores/household.js";
import DigestScheduleForm from "../DigestScheduleForm.vue";

vi.mock("@/api/http.js", async (importOriginal) => ({
  ...(await importOriginal()),
  patch: vi.fn(),
}));

const text = en.pages.settings.notifications.schedule;
const QUIET = { from: "23:00", to: "06:00" };

// The form as DigestSettings shows it: only with a loaded profile.
function mountForm(profile = { locale: "ro" }) {
  const pinia = createPinia();
  const household = useHouseholdStore(pinia);
  household.profile = profile;
  household.state = "loaded";
  const wrapper = mount(DigestScheduleForm, {
    global: { plugins: [createAppI18n("en"), createAppVuetify(), pinia] },
  });
  return { wrapper, household };
}

const find = (wrapper, id) => wrapper.find(`[data-testid="${id}"]`);
const input = (wrapper, id) => wrapper.get(`[data-testid="${id}"] input`);

async function save(wrapper) {
  await wrapper.get("form").trigger("submit");
  await flushPromises();
}

describe("DigestScheduleForm", () => {
  afterEach(() => {
    vi.resetAllMocks();
  });

  it("starts from the saved digest time and quiet hours; the switch hides From/To and shows the saved ones again", async () => {
    const { wrapper } = mountForm({ digestTime: "07:30", quietHours: QUIET });

    expect(input(wrapper, "digest-time").element.value).toBe("07:30");
    expect(input(wrapper, "quiet-switch").element.checked).toBe(true);
    expect(input(wrapper, "quiet-from").element.value).toBe("23:00");
    expect(input(wrapper, "quiet-to").element.value).toBe("06:00");

    await input(wrapper, "quiet-switch").setValue(false);
    expect(find(wrapper, "quiet-from").exists()).toBe(false);
    expect(find(wrapper, "quiet-to").exists()).toBe(false);

    await input(wrapper, "quiet-switch").setValue(true);
    expect(input(wrapper, "quiet-from").element.value).toBe("23:00");
    expect(input(wrapper, "quiet-to").element.value).toBe("06:00");
  });

  it("saves the digest time and quiet hours in one PATCH, updates the profile and says Saved; off sends null", async () => {
    const { wrapper, household } = mountForm();
    expect(input(wrapper, "quiet-switch").element.checked).toBe(false);

    patch.mockResolvedValueOnce({
      locale: "ro",
      digestTime: "07:30",
      quietHours: { from: "22:00", to: "07:00" },
    });
    await input(wrapper, "digest-time").setValue("07:30");
    await input(wrapper, "quiet-switch").setValue(true);
    expect(input(wrapper, "quiet-from").element.value).toBe("22:00");
    expect(input(wrapper, "quiet-to").element.value).toBe("07:00");
    await save(wrapper);

    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch).toHaveBeenCalledWith("/me", {
      digestTime: "07:30",
      quietHours: { from: "22:00", to: "07:00" },
    });
    expect(household.profile.quietHours).toEqual({
      from: "22:00",
      to: "07:00",
    });
    expect(wrapper.get('[data-testid="digest-saved"]').text()).toBe(text.saved);

    patch.mockResolvedValueOnce({ locale: "ro", digestTime: "07:30" });
    await input(wrapper, "quiet-switch").setValue(false);
    await save(wrapper);

    expect(patch).toHaveBeenLastCalledWith("/me", {
      digestTime: "07:30",
      quietHours: null,
    });
    expect(household.profile.quietHours).toBeUndefined();
  });

  it("sends nothing for a bad digest time or From equal to To, and shows each error on its field", async () => {
    const { wrapper } = mountForm({ quietHours: QUIET });

    await input(wrapper, "digest-time").setValue("");
    await input(wrapper, "quiet-to").setValue("23:00");
    await save(wrapper);

    expect(patch).not.toHaveBeenCalled();
    expect(wrapper.get('[data-testid="digest-time"]').text()).toContain(
      text.errors.time,
    );
    expect(wrapper.get('[data-testid="quiet-error"]').text()).toBe(
      text.errors.same,
    );
  });

  it("checks the digest time and the quiet hours fields on blur, each on its own", async () => {
    const { wrapper } = mountForm({ quietHours: QUIET });

    await input(wrapper, "digest-time").setValue("");
    await input(wrapper, "digest-time").trigger("blur");
    expect(wrapper.get('[data-testid="digest-time"]').text()).toContain(
      text.errors.time,
    );

    await input(wrapper, "quiet-to").setValue("");
    await input(wrapper, "quiet-to").trigger("blur");
    expect(wrapper.get('[data-testid="quiet-to"]').text()).toContain(
      text.errors.time,
    );
    expect(wrapper.get('[data-testid="quiet-from"]').text()).not.toContain(
      text.errors.time,
    );
    expect(patch).not.toHaveBeenCalled();
  });

  it("shows the From-equals-To error only on Save, not on blur", async () => {
    const { wrapper } = mountForm({ quietHours: QUIET });

    await input(wrapper, "quiet-to").setValue("23:00");
    await input(wrapper, "quiet-to").trigger("blur");
    expect(find(wrapper, "quiet-error").exists()).toBe(false);

    await save(wrapper);
    expect(patch).not.toHaveBeenCalled();
    expect(wrapper.get('[data-testid="quiet-error"]').text()).toBe(
      text.errors.same,
    );
  });

  it("shows the API's quietHours error under From/To and a general message for a 500, with the values kept", async () => {
    const { wrapper } = mountForm({ quietHours: QUIET });
    await input(wrapper, "quiet-from").setValue("21:00");

    patch.mockRejectedValueOnce(
      new ApiError(400, "Invalid profile", { quietHours: "Give from and to" }),
    );
    await save(wrapper);

    expect(wrapper.get('[data-testid="quiet-error"]').text()).toBe(
      text.errors.quietHours,
    );
    expect(input(wrapper, "quiet-from").element.value).toBe("21:00");

    patch.mockRejectedValueOnce(new ApiError(500, "Internal"));
    await save(wrapper);

    expect(wrapper.get('[data-testid="digest-failure"]').text()).toBe(
      `${text.saveError} ${enErrors.errors.server}`,
    );
    expect(find(wrapper, "quiet-error").exists()).toBe(false);
    expect(input(wrapper, "quiet-from").element.value).toBe("21:00");
  });

  it("shows the hint as the values change (later, then never, then none) and still saves", async () => {
    const { wrapper } = mountForm({
      digestTime: "08:00",
      quietHours: { from: "22:00", to: "09:00" },
    });

    expect(wrapper.get('[data-testid="digest-hint"]').text()).toBe(
      text.hintLater.replace("{time}", "09:00"),
    );

    await input(wrapper, "digest-time").setValue("23:00");
    expect(wrapper.get('[data-testid="digest-hint"]').text()).toBe(
      text.hintNever,
    );

    await input(wrapper, "digest-time").setValue("12:00");
    expect(find(wrapper, "digest-hint").exists()).toBe(false);

    await input(wrapper, "digest-time").setValue("23:00");
    patch.mockResolvedValueOnce({
      locale: "ro",
      digestTime: "23:00",
      quietHours: { from: "22:00", to: "09:00" },
    });
    await save(wrapper);

    expect(patch).toHaveBeenCalledWith("/me", {
      digestTime: "23:00",
      quietHours: { from: "22:00", to: "09:00" },
    });
  });
});
