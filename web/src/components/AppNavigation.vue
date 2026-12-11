<script setup>
import { computed, ref, watch } from "vue";
import { useDisplay } from "vuetify";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import HouseholdSwitcher from "@/components/HouseholdSwitcher.vue";
import LanguageSwitcher from "@/components/LanguageSwitcher.vue";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { svgIcon } from "@/svgIcon.js";

const { mobile } = useDisplay();
const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const household = useHouseholdStore();

// Here, not in the switcher, which shows only once the list holds two households (R7). Again after
// a create or join; a failed load keeps the switcher hidden until the list changes.
watch(() => household.householdIds, household.loadHouseholds, {
  immediate: true,
});
const showSwitcher = computed(() => household.households.length >= 2);

// A Google account may have no display name.
const userName = computed(
  () => auth.user?.displayName ?? auth.user?.email ?? "",
);

const signOutFailed = ref(false);

// The user stays signed in when Firebase fails, so they are told and can try again (VUE-5).
async function signOut() {
  signOutFailed.value = false;
  try {
    await auth.signOut();
  } catch {
    signOutFailed.value = true;
    return;
  }
  await router.push({ name: "sign-in" });
}

const items = [
  // sun
  {
    to: "/",
    label: "nav.today",
    icon: svgIcon(
      "M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
    ),
  },
  // house
  {
    to: "/rooms",
    label: "nav.rooms",
    icon: svgIcon("M3 11l9-8l9 8M5 10v10h14V10M10 20v-6h4v6"),
  },
  // list
  {
    to: "/chores",
    label: "nav.chores",
    icon: svgIcon("M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"),
  },
  // calendar; desktop only: the bottom navigation keeps five items on a phone (R8)
  {
    to: "/calendar",
    label: "calendar.title",
    icon: svgIcon("M4 5h16v15H4zM4 10h16M8 3v4M16 3v4"),
    desktopOnly: true,
  },
  // clock
  {
    to: "/history",
    label: "nav.history",
    icon: svgIcon("M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM12 7v5l3 2"),
  },
  // sliders
  {
    to: "/settings",
    label: "nav.settings",
    icon: svgIcon(
      "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
    ),
  },
];
const phoneItems = items.filter((item) => !item.desktopOnly);
</script>

<template>
  <template v-if="mobile">
    <v-app-bar flat height="56" extension-height="56">
      <v-app-bar-title>{{ t("common.appName") }}</v-app-bar-title>
      <span class="user-name text-truncate mr-1">{{ userName }}</span>
      <v-btn
        variant="text"
        min-height="44"
        data-testid="sign-out"
        @click="signOut"
        >{{ t("auth.signOut") }}</v-btn
      >
      <LanguageSwitcher class="mr-2" />
      <!-- Its own row: the bar has no room left at 360px (VUE-6). -->
      <template v-if="showSwitcher" #extension>
        <HouseholdSwitcher class="px-3 flex-grow-1" />
      </template>
    </v-app-bar>
    <!-- The bar's colour goes to every button, so the active one takes primary through active-color (R3). -->
    <v-bottom-navigation
      tag="nav"
      grow
      height="64"
      bg-color="surface-light"
      data-testid="bottom-nav"
      :aria-label="t('nav.main')"
    >
      <v-btn
        v-for="item in phoneItems"
        :key="item.to"
        :to="item.to"
        active-color="primary"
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
    color="surface-light"
    tag="nav"
    data-testid="sidebar"
    :aria-label="t('nav.main')"
  >
    <template #prepend>
      <HouseholdSwitcher class="pa-3" />
    </template>
    <!-- A list item uses its colour only when active: the current page in primary (R3). -->
    <v-list nav color="primary">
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
      <div class="pa-3">
        <div class="text-truncate mb-2">{{ userName }}</div>
        <v-btn
          variant="text"
          min-height="44"
          class="mb-2"
          data-testid="sign-out"
          @click="signOut"
          >{{ t("auth.signOut") }}</v-btn
        >
        <LanguageSwitcher />
      </div>
    </template>
  </v-navigation-drawer>
  <v-snackbar
    v-model="signOutFailed"
    color="error"
    data-testid="sign-out-error"
  >
    {{ t("auth.error.signOut") }}
  </v-snackbar>
</template>

<style scoped>
/* The app bar must still fit on a 360px screen with the name, the button and the switcher. */
.user-name {
  max-width: 6rem;
}

/* Vuetify gives each bottom-navigation button min-width: 80px; five of them must fit in 360px (VUE-6). */
.v-bottom-navigation .v-bottom-navigation__content > .nav-link {
  min-width: 0;
}

/* The current page is bold, so it is not shown by colour alone (R4). */
.nav-link[aria-current="page"],
.nav-link[aria-current="page"] :deep(.v-list-item-title) {
  font-weight: 700;
}
</style>
