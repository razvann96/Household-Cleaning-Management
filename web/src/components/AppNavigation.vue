<script setup>
import { h } from "vue";
import { useDisplay } from "vuetify";
import { useI18n } from "vue-i18n";
import LanguageSwitcher from "@/components/LanguageSwitcher.vue";

const { mobile } = useDisplay();
const { t } = useI18n();

// A tiny inline-SVG icon from one path, so no icon font or icon set is needed.
function icon(path) {
  return () =>
    h(
      "svg",
      {
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": 2,
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "aria-hidden": "true",
      },
      [h("path", { d: path })],
    );
}

const items = [
  // sun
  {
    to: "/",
    label: "nav.today",
    icon: icon(
      "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    ),
  },
  // house
  {
    to: "/rooms",
    label: "nav.rooms",
    icon: icon("M3 11l9-8l9 8M5 10v10h14V10M10 20v-6h4v6"),
  },
  // clock
  {
    to: "/history",
    label: "nav.history",
    icon: icon("M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7v5l3 2"),
  },
  // sliders
  {
    to: "/settings",
    label: "nav.settings",
    icon: icon("M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4"),
  },
];
</script>

<template>
  <template v-if="mobile">
    <v-app-bar flat height="56">
      <v-app-bar-title>{{ t("common.appName") }}</v-app-bar-title>
      <LanguageSwitcher class="mr-2" />
    </v-app-bar>
    <v-bottom-navigation
      tag="nav"
      grow
      height="64"
      data-testid="bottom-nav"
      :aria-label="t('nav.main')"
    >
      <v-btn
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="nav-link"
      >
        <v-icon :icon="item.icon" />
        <span>{{ t(item.label) }}</span>
      </v-btn>
    </v-bottom-navigation>
  </template>
  <v-navigation-drawer
    v-else
    permanent
    width="240"
    tag="nav"
    data-testid="sidebar"
    :aria-label="t('nav.main')"
  >
    <v-list nav>
      <v-list-item
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="t(item.label)"
        class="nav-link"
      />
    </v-list>
    <template #append>
      <div class="pa-3"><LanguageSwitcher /></div>
    </template>
  </v-navigation-drawer>
</template>

<style scoped>
/* The current page is bold, so it is not shown by colour alone (R4). */
.nav-link[aria-current="page"],
.nav-link[aria-current="page"] :deep(.v-list-item-title) {
  font-weight: 700;
}
</style>
