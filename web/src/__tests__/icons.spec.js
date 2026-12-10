import {
  mdiBroom,
  mdiHomeOutline,
  mdiPowerPlugOutline,
  mdiVacuumOutline,
} from "@mdi/js";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { h } from "vue";
import { VSelect } from "vuetify/components";
import { aliases } from "vuetify/iconsets/mdi-svg";
import catalog from "@/i18n/locales/catalog/en.json";
import { iconOf } from "@/icons.js";
import { createAppVuetify } from "@/plugins/vuetify";

const FALLBACKS = {
  room: mdiHomeOutline,
  appliance: mdiPowerPlugOutline,
  action: mdiBroom,
};
const KEYS = {
  room: Object.keys(catalog.catalog.roomTypes),
  appliance: Object.keys(catalog.catalog.appliances),
  action: Object.keys(catalog.catalog.actions),
};

describe("iconOf", () => {
  it("gives every catalog room type, appliance and action its own icon", () => {
    for (const [kind, keys] of Object.entries(KEYS)) {
      for (const key of keys) {
        expect(iconOf(kind, key), `${kind} ${key}`).not.toBe(FALLBACKS[kind]);
      }
    }
    expect(iconOf("action", "vacuum")).toBe(mdiVacuumOutline);
  });

  it("gives a missing, custom or prototype key the generic icon of its kind", () => {
    for (const kind of Object.keys(FALLBACKS)) {
      for (const key of [null, undefined, "custom", "constructor"]) {
        expect(iconOf(kind, key), `${kind} ${key}`).toBe(FALLBACKS[kind]);
      }
    }
  });
});

describe("the global icon set", () => {
  it("draws the select arrow as an inline SVG path", () => {
    const wrapper = mount(
      { render: () => h(VSelect, { items: ["a"], label: "Pick" }) },
      { global: { plugins: [createAppVuetify()] } },
    );

    const paths = wrapper
      .findAll("svg path")
      .map((path) => path.attributes("d"));
    expect(paths).toContain(aliases.dropdown.replace(/^svg:/, ""));
  });
});
