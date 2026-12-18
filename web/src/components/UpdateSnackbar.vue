<script setup>
import { useI18n } from "vue-i18n";
import { useRegisterSW } from "virtual:pwa-register/vue";

const { t } = useI18n();
// Registers the service worker; needRefresh turns true when a new version waits (registerType "prompt").
const { needRefresh, updateServiceWorker } = useRegisterSW();
</script>

<template>
  <!-- Stays until the member acts; at the top, so it never covers Today's Undo snackbar.
       Later closes it without a reload; the new version loads at the next visit. -->
  <v-snackbar
    v-model="needRefresh"
    timeout="-1"
    location="top"
    data-testid="update-snackbar"
  >
    {{ t("install.update.message") }}
    <template #actions>
      <v-btn
        min-height="44"
        data-testid="update-later"
        @click="needRefresh = false"
      >
        {{ t("install.update.later") }}
      </v-btn>
      <v-btn
        min-height="44"
        data-testid="update-reload"
        @click="updateServiceWorker(true)"
      >
        {{ t("install.update.reload") }}
      </v-btn>
    </template>
  </v-snackbar>
</template>
