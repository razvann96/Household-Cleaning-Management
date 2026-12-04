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
});
