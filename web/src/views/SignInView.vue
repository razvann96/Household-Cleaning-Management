<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import LanguageSwitcher from "@/components/LanguageSwitcher.vue";
import { safeRedirect } from "@/router/redirect.js";
import { useAuthStore } from "@/stores/auth.js";

const POPUP_ERRORS = [
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/popup-blocked",
];

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const pending = ref(false);
const errorKey = ref(null);

// A translated key only: Firebase and API messages are for developers (VUE-5).
function signInErrorKey(error) {
  return POPUP_ERRORS.includes(error?.code)
    ? "auth.error.popup"
    : "auth.error.failed";
}

// Navigates only after signIn() resolves: the profile exists by then (R3).
async function signIn() {
  pending.value = true;
  errorKey.value = null;
  try {
    await auth.signIn();
    await router.replace(safeRedirect(route.query.redirect));
  } catch (error) {
    errorKey.value = signInErrorKey(error);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <BasePage :title="t('auth.title')">
    <p class="mb-4">{{ t("auth.intro") }}</p>
    <v-btn
      size="large"
      color="primary"
      data-testid="google-sign-in"
      :loading="pending"
      @click="signIn"
    >
      {{ t("auth.google") }}
    </v-btn>
    <BaseState v-if="errorKey" type="error" :message="t(errorKey)" />
    <div class="mt-6"><LanguageSwitcher /></div>
  </BasePage>
</template>
