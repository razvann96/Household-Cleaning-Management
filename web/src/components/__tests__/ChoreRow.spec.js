import {
  mdiAlertCircleOutline,
  mdiBroom,
  mdiDotsVertical,
  mdiVacuumOutline,
} from "@mdi/js";
import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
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

function mountRow(chore, locale = "en", options = {}) {
  return mount(ChoreRow, {
    props: { chore: { ...BASE, ...chore }, timezone: "Europe/Bucharest" },
    global: { plugins: [createAppI18n(locale), createAppVuetify()] },
    ...options,
  });
}

// jsdom has no Touch constructor: a plain event carries the touch lists.
function touch(type, x, y) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const list = [{ clientX: x, clientY: y }];
  Object.defineProperty(event, "touches", { value: list });
  Object.defineProperty(event, "changedTouches", { value: list });
  return event;
}

describe("ChoreRow", () => {
  let mounted;

  afterEach(() => {
    vi.useRealTimers();
    mounted?.unmount();
    mounted = null;
    document.body.innerHTML = "";
  });

  it("a 500 ms touch hold on a chore row opens its menu with Edit, Delete and History", async () => {
    vi.useFakeTimers();
    mounted = mountRow({}, "en", { attachTo: document.body });

    mounted.get(".v-card").element.dispatchEvent(touch("touchstart", 20, 20));
    vi.advanceTimersByTime(500);
    await nextTick();

    for (const id of ["edit-chore", "delete-chore", "chore-history"]) {
      expect(
        document.body.querySelector(`[data-testid="${id}"]`),
      ).not.toBeNull();
    }
  });

  it("a row outside the All chores page has no History link (R4)", () => {
    const wrapper = mountRow({});

    expect(wrapper.find('[data-testid="chore-history-link"]').exists()).toBe(
      false,
    );
  });

  it("shows 'never done' and no badge for a chore never done and without a due date", () => {
    const wrapper = mountRow({});

    expect(wrapper.text()).toContain("Never done");
    expect(wrapper.find('[data-testid="due-badge"]').exists()).toBe(false);
  });

  it("shows the repeat of a one-off, the text of a fixed rule, and a generic text for a rule the form cannot edit", () => {
    const once = mountRow({ recurrence: { type: "once" } });
    const weekly = mountRow({
      recurrence: { type: "fixed", rule: "FREQ=WEEKLY;BYDAY=MO" },
    });
    const other = mountRow({
      recurrence: { type: "fixed", rule: "FREQ=MONTHLY;BYDAY=FR,1FR" },
    });

    expect(once.text()).toContain("One-off");
    expect(weekly.text()).toContain("Every week on Monday");
    expect(other.text()).toContain("On fixed days");
    expect(other.text()).not.toContain("Every");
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
