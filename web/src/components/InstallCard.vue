<script setup>
import { useI18n } from "vue-i18n";
import { useInstallStore } from "@/stores/install.js";

const { t } = useI18n();
const store = useInstallStore();
</script>

<template>
  <!-- Nothing when installed or without an install path (R7); the store decides. -->
  <v-card v-if="store.visible" variant="outlined" data-testid="install-card">
    <v-card-title class="text-wrap">{{ t("install.cardTitle") }}</v-card-title>
    <v-card-text>
      <p class="mb-2">{{ t("install.intro") }}</p>
      <v-btn
        v-if="store.mode === 'prompt'"
        color="primary"
        min-height="44"
        data-testid="install-button"
        @click="store.install()"
      >
        {{ t("install.button") }}
      </v-btn>
      <template v-else>
        <p>{{ t("install.ios.intro") }}</p>
        <ol class="pl-6" data-testid="install-ios-steps">
          <li>{{ t("install.ios.share") }}</li>
          <li>{{ t("install.ios.add") }}</li>
        </ol>
      </template>
    </v-card-text>
  </v-card>
</template>
