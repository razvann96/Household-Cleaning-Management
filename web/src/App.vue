<script setup>
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { RouterView, useRoute, useRouter } from "vue-router";
import AppNavigation from "@/components/AppNavigation.vue";
import BaseState from "@/components/BaseState.vue";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";

const { t } = useI18n();
const auth = useAuthStore();
const household = useHouseholdStore();
const route = useRoute();
const router = useRouter();

// The store is "loading" during a retry; the gate stays until the guard has decided.
const retrying = ref(false);

// Without the profile the app cannot tell a new user from a failure: no page, only a retry (R4).
const showProfileError = computed(
  () =>
    Boolean(auth.user) &&
    Boolean(route.meta.requiresAuth) &&
    (household.state === "error" || retrying.value),
);

async function retry() {
  retrying.value = true;
  try {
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
  } finally {
    retrying.value = false;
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
          <BaseState type="error" :message="t('onboarding.profileError')" />
          <v-btn
            color="primary"
            min-height="44"
            data-testid="profile-retry"
            :loading="retrying"
            @click="retry"
          >
            {{ t("onboarding.retry") }}
          </v-btn>
        </template>
        <RouterView v-else />
      </div>
    </v-main>
  </v-app>
</template>
