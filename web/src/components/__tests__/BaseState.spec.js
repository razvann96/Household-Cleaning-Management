import { mdiAlertCircleOutline, mdiInboxOutline } from "@mdi/js";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import BaseState from "../BaseState.vue";

function mountState(props) {
  return mount(BaseState, {
    props,
    global: { plugins: [createAppI18n("en"), createAppVuetify()] },
  });
}

describe("BaseState", () => {
  it("shows the given text as a status for an empty state", () => {
    const wrapper = mountState({ type: "empty", message: "No chores yet" });

    expect(wrapper.attributes("role")).toBe("status");
    expect(wrapper.text()).toBe("No chores yet");
  });

  it("announces an error as an alert, with the default text when none is given", () => {
    const wrapper = mountState({ type: "error" });

    expect(wrapper.attributes("role")).toBe("alert");
    expect(wrapper.text()).toBe("Something went wrong.");
  });

  it("shows a hidden icon above the text for the empty and error states", () => {
    for (const [type, path] of [
      ["empty", mdiInboxOutline],
      ["error", mdiAlertCircleOutline],
    ]) {
      const wrapper = mountState({ type, message: "Text" });
      const icon = wrapper.find('[data-testid="state-icon"]');

      expect(icon.attributes("aria-hidden")).toBe("true");
      expect(icon.find("svg path").attributes("d")).toBe(path);
      expect(wrapper.text()).toBe("Text");
    }
  });

  it("shows the spinner, not an icon, while loading", () => {
    const wrapper = mountState({ type: "loading" });

    expect(wrapper.find(".v-progress-circular").exists()).toBe(true);
    expect(wrapper.find('[data-testid="state-icon"]').exists()).toBe(false);
  });
});
