<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";
import AccountDataSettings from "@/components/AccountDataSettings.vue";
import AppearanceSettings from "@/components/AppearanceSettings.vue";
import AwayPeriodSettings from "@/components/AwayPeriodSettings.vue";
import BasePage from "@/components/BasePage.vue";
import DigestSettings from "@/components/DigestSettings.vue";
import InstallCard from "@/components/InstallCard.vue";
import InviteLinks from "@/components/InviteLinks.vue";
import MemberPreferencesForm from "@/components/MemberPreferencesForm.vue";
import MembersSettings from "@/components/MembersSettings.vue";
import { useHouseholdStore } from "@/stores/household.js";
import { useInstallStore } from "@/stores/install.js";

const { t } = useI18n();
const household = useHouseholdStore();
const install = useInstallStore();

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
    <section class="mb-6" data-testid="preferences">
      <MemberPreferencesForm />
    </section>
    <!-- Only with a loaded profile: the section starts from the saved theme. -->
    <section
      v-if="household.state === 'loaded'"
      class="mb-6"
      data-testid="appearance"
    >
      <AppearanceSettings />
    </section>
    <!-- Only with a loaded profile: no false "No away period" while loading or after a failure. -->
    <section
      v-if="household.state === 'loaded'"
      class="mb-6"
      data-testid="away"
    >
      <AwayPeriodSettings />
    </section>
    <section class="mb-6" data-testid="notifications">
      <DigestSettings />
    </section>
    <section class="mb-6" data-testid="members">
      <MembersSettings />
    </section>
    <section class="mb-6" data-testid="invites">
      <InviteLinks />
    </section>
    <!-- No bare heading when installed or without an install path (R7). -->
    <section v-if="install.visible" class="mb-6" data-testid="app-section">
      <h2 class="text-h6 mb-2">{{ t("install.title") }}</h2>
      <InstallCard />
    </section>
    <section class="mb-6" data-testid="account-data">
      <AccountDataSettings />
    </section>
    <section data-testid="system-status">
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
