import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createAppI18n } from "@/i18n";
import { createAppVuetify } from "@/plugins/vuetify";
import PlanRow from "../PlanRow.vue";

const CHORE = {
  id: "c1",
  title: "Wipe",
  minutes: 5,
  action: null,
  due: null,
  room: { name: "Kitchen" },
};
const ACTIONS = ["partial", "skipped", "postponed", "yesterday"];

let wrapper;

function mountRow(props = {}) {
  wrapper = mount(PlanRow, {
    props: { chore: CHORE, ...props },
    global: { plugins: [createAppI18n("en"), createAppVuetify()] },
    attachTo: document.body,
  });
  return wrapper;
}

// jsdom has no Touch constructor: a plain event carries the touch lists.
function touch(type, x, y) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const list = [{ clientX: x, clientY: y }];
  Object.defineProperty(event, "touches", { value: list });
  Object.defineProperty(event, "changedTouches", { value: list });
  return event;
}

async function hold(row) {
  vi.useFakeTimers();
  row.get(".v-card").element.dispatchEvent(touch("touchstart", 20, 20));
  vi.advanceTimersByTime(500);
  await nextTick();
}

const menuItem = (action) =>
  document.body.querySelector(`[data-testid="plan-${action}"]`);

describe("PlanRow", () => {
  afterEach(() => {
    vi.useRealTimers();
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = "";
  });

  it("a 500 ms touch hold on a plan row opens its menu with the four other states", async () => {
    await hold(mountRow());

    for (const action of ACTIONS) {
      expect(menuItem(action)).not.toBeNull();
    }
  });
});
