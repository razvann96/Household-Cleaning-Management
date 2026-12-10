import {
  mdiAlertCircleOutline,
  mdiBroom,
  mdiDotsVertical,
  mdiVacuumOutline,
} from "@mdi/js";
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

  it("shows the repeat of a one-off and of a fixed-rule chore", () => {
    const once = mountRow({ recurrence: { type: "once" } });
    const fixed = mountRow({
      recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    });

    expect(once.text()).toContain("One-off");
    expect(fixed.text()).toContain("On fixed days");
    expect(fixed.text()).not.toContain("Every");
  });

  it("shows the action icon, or the generic one for a chore without an action", () => {
    const iconOf = (wrapper) =>
      wrapper.get('[data-testid="chore-icon"] svg path').attributes("d");

    expect(iconOf(mountRow({ action: "vacuum" }))).toBe(mdiVacuumOutline);
    expect(iconOf(mountRow({ action: null }))).toBe(mdiBroom);
  });

  it("shows an icon on the overdue chip and a drawn ⋮ that keeps its label", () => {
    const wrapper = mountRow({ due: "overdue" });

    const badge = wrapper.get('[data-testid="due-badge"]');
    expect(badge.get("svg path").attributes("d")).toBe(mdiAlertCircleOutline);
    expect(badge.text()).toBe("Overdue");
    const actions = wrapper.get('[data-testid="chore-actions"]');
    expect(actions.get("svg path").attributes("d")).toBe(mdiDotsVertical);
    expect(actions.attributes("aria-label")).toBe("Actions for Wipe");
  });

  it("shows each detail as its own item after a hidden icon", () => {
    const items = mountRow({}).findAll('[data-testid="chore-meta"]');

    expect(items.map((item) => item.text())).toEqual([
      "5 min",
      "Effort 1/3",
      expect.stringContaining("30"),
      "Never done",
    ]);
    for (const item of items) {
      expect(item.get(".v-icon").attributes("aria-hidden")).toBe("true");
      expect(item.find("svg").exists()).toBe(true);
    }
  });

  it("shows the recurrence in Romanian with its number", () => {
    const wrapper = mountRow({}, "ro");

    expect(wrapper.text()).toMatch(/La fiecare .*30/);
  });
});
