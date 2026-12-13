import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/i18n";
import en from "@/i18n/locales/account/en.json";
import { createAppVuetify } from "@/plugins/vuetify";
import HistoryRow from "../HistoryRow.vue";

describe("HistoryRow", () => {
  it("names an author who deleted their account Former member", () => {
    const wrapper = mount(HistoryRow, {
      props: {
        // Skipped: no photo menu, which needs the household stores.
        completion: {
          id: "c1",
          chore: { id: "c1", title: "Descale the kettle" },
          room: null,
          by: { uid: null, name: null },
          status: "skipped",
          doneAt: "2026-12-02T10:00:00.000Z",
          minutes: 0,
        },
        timezone: "Europe/Bucharest",
      },
      global: {
        plugins: [createAppI18n("en"), createAppVuetify(), createPinia()],
      },
    });

    expect(wrapper.text()).toContain(en.account.formerMember);
  });
});
