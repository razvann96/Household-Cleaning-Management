<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { ApiError } from "@/api/http.js";
import { failureMessage } from "@/apiErrors.js";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import LanguageSwitcher from "@/components/LanguageSwitcher.vue";
import { safeRedirect } from "@/router/redirect.js";
import { POPUP_ERRORS, useAuthStore } from "@/stores/auth.js";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const pending = ref(false);
const message = ref(null); // { key, reason? } of a failed sign-in

// A translated key only: Firebase and API messages are for developers (VUE-5).
function signInErrorKey(error) {
  return POPUP_ERRORS.includes(error?.code)
    ? "auth.error.popup"
    : "auth.error.failed";
}

// Navigates only after signIn() resolves: the profile exists by then (R3).
async function signIn() {
  pending.value = true;
  message.value = null;
  try {
    await auth.signIn();
    await router.replace(safeRedirect(route.query.redirect));
  } catch (error) {
    // The profile request fails with an ApiError; the popup with a Firebase code, shown as before.
    message.value =
      error instanceof ApiError
        ? failureMessage("auth.error.profile", error)
        : { key: signInErrorKey(error) };
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <BasePage :title="t('auth.title')">
    <!-- After a sign-out the user did not ask for; cleared at the next sign-in (R6). -->
    <v-alert
      v-if="auth.sessionEnded"
      type="info"
      variant="tonal"
      class="mb-4"
      data-testid="session-ended"
    >
      {{ t("auth.sessionEnded") }}
    </v-alert>
    <!-- After the member deleted their account; cleared at the next sign-in. -->
    <v-alert
      v-if="auth.accountDeleted"
      type="info"
      variant="tonal"
      class="mb-4"
      data-testid="account-deleted"
    >
      {{ t("account.deleted") }}
    </v-alert>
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
    <BaseState
      v-if="message"
      type="error"
      :message="t(message.key)"
      :reason="message.reason"
    />
    <div class="mt-6"><LanguageSwitcher /></div>
  </BasePage>
</template>
