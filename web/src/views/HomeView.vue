<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";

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
  <main>
    <h1>{{ t("common.appName") }}</h1>
    <p role="status">
      <template v-if="status === 'loading'">{{ t("home.checking") }}</template>
      <template v-else-if="status === 'ok'">
        {{ t("home.apiWorking") }}
        <br />
        {{ t("home.uptime", { seconds: uptimeSeconds }) }}
      </template>
      <template v-else>{{ t("home.apiUnreachable") }}</template>
    </p>
  </main>
</template>
