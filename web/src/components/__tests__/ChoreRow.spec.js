import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import ChoreRow from "../ChoreRow.vue";

const BASE = {
  title: "Wipe",
  minutes: 5,
  effort: 1,
  recurrence: { type: "elastic", everyDays: 30 },
  lastDoneAt: null,
  due: null,
};

function mountRow(chore, locale = "en") {
  return mount(ChoreRow, {
    props: { chore: { ...BASE, ...chore }, timezone: "Europe/Bucharest" },
    global: { plugins: [createAppI18n(locale), createAppVuetify()] },
  });
}

describe("ChoreRow", () => {
  it("shows 'never done' and no badge for a chore never done and without a due date", () => {
    const wrapper = mountRow({});

    expect(wrapper.text()).toContain("Never done");
    expect(wrapper.find('[data-testid="due-badge"]').exists()).toBe(false);
  });

  it("shows no recurrence text for a recurrence that is not elastic", () => {
    const wrapper = mountRow({ recurrence: { type: "fixed", weekday: 1 } });

    expect(wrapper.text()).not.toContain("Every");
  });

  it("shows the recurrence in Romanian with its number", () => {
    const wrapper = mountRow({}, "ro");

    expect(wrapper.text()).toMatch(/La fiecare .*30/);
  });
});
