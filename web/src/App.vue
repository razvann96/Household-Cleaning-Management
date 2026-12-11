<script setup>
import { computed, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { RouterView, useRoute, useRouter } from "vue-router";
import { useTheme } from "vuetify";
import { reasonOfStatus } from "@/apiErrors.js";
import AppNavigation from "@/components/AppNavigation.vue";
import BaseState from "@/components/BaseState.vue";
import UpdateSnackbar from "@/components/UpdateSnackbar.vue";
import { watchRemoval } from "@/householdExit.js";
import { watchSession } from "@/sessionExit.js";
import { SUPPORTED_LOCALES, setLocale } from "@/i18n";
import { applyTheme } from "@/plugins/vuetify.js";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useInstallStore } from "@/stores/install.js";
import { DEFAULT_THEME } from "@/theme.js";

const { t, locale } = useI18n();
const auth = useAuthStore();
const household = useHouseholdStore();
const vuetifyTheme = useTheme();
const route = useRoute();
const router = useRouter();
// At app start: the browser fires beforeinstallprompt once, often before a page shows the card.
useInstallStore().listen();

// Set by a failed profile load. A reload (the retry, or the guard on a navigation link) makes
// the store "loading", so the flag, not the state, keeps the gate up until a navigation ends
// with the profile loaded: no page renders before the guard has decided.
const profileFailed = ref(false);

// The profile's language wins at every sign-in (R8). A sign-out (the button, an expired session,
// another tab) makes the next sign-in reload the profile, even as the same user, and each load
// that ends "loaded" applies its language and its theme (ui-themes R4); a sign-out brings back the
// default theme for the sign-in page. A save never changes state, so it never lands here.
// sync: forget() has run before any sign-in that follows; not immediate, as nothing is loaded yet.
watch(
  () => auth.user?.uid,
  (uid) => {
    if (!uid) {
      household.forget();
      applyTheme(vuetifyTheme, DEFAULT_THEME);
    }
  },
  { flush: "sync" },
);
watch(
  () => household.state,
  (state) => {
    if (state === "error") {
      profileFailed.value = true;
    }
    if (state === "loaded") {
      const code = household.profile?.locale;
      if (SUPPORTED_LOCALES.includes(code) && code !== locale.value) {
        setLocale(locale, code); // over this browser's saved choice
      }
      applyTheme(vuetifyTheme, household.profile?.theme); // none: the default
    }
  },
  { immediate: true },
);
const removeAfterEach = router.afterEach(() => {
  if (household.state === "loaded") {
    profileFailed.value = false;
  }
});
onUnmounted(removeAfterEach);
// A member removed while the app is open leaves that household with a notice (removed-member-redirect).
const stopRemovalWatch = watchRemoval(router);
onUnmounted(stopRemovalWatch);
// An ended session opens sign-in with the page to return to (session-expired-redirect).
const stopSessionWatch = watchSession(router);
onUnmounted(stopSessionWatch);

// Without the profile the app cannot tell a new user from a failure: no page, only a retry (R4).
const showProfileError = computed(
  () =>
    Boolean(auth.user) &&
    Boolean(route.meta.requiresAuth) &&
    profileFailed.value,
);

async function retry() {
  await household.ensureLoaded(auth.user.uid);
  if (household.state === "loaded") {
    // force: the same path skips the guards otherwise, and the guard decides on onboarding (R3).
    await router.replace({
      path: route.path,
      query: route.query,
      hash: route.hash,
      force: true,
    });
  }
}
</script>

<template>
  <v-app>
    <!-- Hidden on the sign-in page too: no link works before the profile exists (R8). -->
    <AppNavigation v-if="auth.user && route.name !== 'sign-in'" />
    <v-main>
      <div class="pa-4">
        <template v-if="showProfileError">
          <BaseState
            type="error"
            :message="t('onboarding.profileError')"
            :reason="reasonOfStatus(household.errorStatus)"
          />
          <v-btn
            color="primary"
            min-height="44"
            data-testid="profile-retry"
            :loading="household.state === 'loading'"
            @click="retry"
          >
            {{ t("onboarding.retry") }}
          </v-btn>
        </template>
        <RouterView v-else />
      </div>
    </v-main>
    <UpdateSnackbar />
    <!-- Outside v-main: it shows on any landing page, onboarding included. -->
    <v-snackbar
      :model-value="household.removedNotice"
      data-testid="removed-notice"
      @update:model-value="(open) => open || household.clearRemovedNotice()"
    >
      {{ t("members.removedNotice") }}
    </v-snackbar>
  </v-app>
</template>
