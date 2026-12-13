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

// A drag on the row content, where v-touch listens; the row is 300 px wide.
function swipe(row, moves) {
  const el = row.get(".swipe-content").element;
  Object.defineProperty(el, "clientWidth", { value: 300, configurable: true });
  el.dispatchEvent(touch("touchstart", 10, 10));
  for (const [x, y] of moves) {
    el.dispatchEvent(touch("touchmove", x, y));
  }
  const [x, y] = moves.at(-1);
  el.dispatchEvent(touch("touchend", x, y));
}

const transformOf = (row) =>
  row.get(".swipe-content").attributes("style") ?? "";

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

  it("a rightward swipe past 40% of the row emits done once and puts the row back", async () => {
    const row = mountRow();
    const el = row.get(".swipe-content").element;
    Object.defineProperty(el, "clientWidth", { value: 300 });

    el.dispatchEvent(touch("touchstart", 10, 10));
    el.dispatchEvent(touch("touchmove", 140, 10));
    await nextTick();
    expect(transformOf(row)).toContain("translateX(130px)");
    expect(row.find('[data-testid="swipe-backdrop"]').exists()).toBe(true);
    el.dispatchEvent(touch("touchend", 140, 10));
    await nextTick();

    expect(row.emitted("done")).toHaveLength(1);
    expect(transformOf(row)).toContain("translateX(0px)");
  });

  it("a short, a leftward and a mostly vertical swipe emit nothing", async () => {
    const row = mountRow();

    swipe(row, [[110, 10]]);
    expect(row.emitted("done"), "short").toBeUndefined();

    const el = row.get(".swipe-content").element;
    el.dispatchEvent(touch("touchstart", 200, 10));
    el.dispatchEvent(touch("touchmove", 50, 10));
    await nextTick();
    expect(transformOf(row), "leftward shift").toContain("translateX(0px)");
    el.dispatchEvent(touch("touchend", 50, 10));
    expect(row.emitted("done"), "leftward").toBeUndefined();

    // Past the 40% threshold horizontally, but more vertical than horizontal.
    el.dispatchEvent(touch("touchstart", 10, 10));
    el.dispatchEvent(touch("touchmove", 160, 260));
    await nextTick();
    expect(transformOf(row), "vertical shift").toContain("translateX(0px)");
    el.dispatchEvent(touch("touchend", 160, 260));
    expect(row.emitted("done"), "vertical").toBeUndefined();
  });

  it("a pending row ignores a swipe and a hold", async () => {
    const row = mountRow({ pending: true });

    swipe(row, [[140, 10]]);
    await hold(row);

    expect(row.emitted("done")).toBeUndefined();
    for (const action of ACTIONS) {
      expect(menuItem(action)).toBeNull();
    }
  });
});
