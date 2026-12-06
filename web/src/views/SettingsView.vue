<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";
import BasePage from "@/components/BasePage.vue";

const { t } = useI18n();

const status = ref("loading"); // loading | ok | unreachable
const uptimeSeconds = ref(0);

onMounted(async () => {
  try {
    const health = await get("/health");
    if (health?.status === "ok") {
      uptimeSeconds.value = health.uptimeSeconds;
      status.value = "ok";
      return;
    }
  } catch {
    // Any failure means the same to the user: the API does not answer.
  }
  status.value = "unreachable";
});
</script>

<template>
  <BasePage :title="t('pages.settings.title')">
    <section class="mb-6">
      <v-btn
        to="/onboarding"
        variant="tonal"
        min-height="44"
        data-testid="new-household"
      >
        {{ t("onboarding.newHousehold") }}
      </v-btn>
    </section>
    <!-- TODO(TD-web-layout-shell-2): member settings replace this page's lone status block. -->
    <section>
      <h2 class="text-h6 mb-2">{{ t("pages.settings.status.title") }}</h2>
      <p role="status">
        <template v-if="status === 'loading'">{{
          t("pages.settings.status.checking")
        }}</template>
        <template v-else-if="status === 'ok'">
          {{ t("pages.settings.status.apiWorking") }}
          <br />
          {{ t("pages.settings.status.uptime", { seconds: uptimeSeconds }) }}
        </template>
        <template v-else>{{
          t("pages.settings.status.apiUnreachable")
        }}</template>
      </p>
    </section>
  </BasePage>
</template>
