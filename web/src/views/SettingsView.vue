<script setup>
import { onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";
import { reasonOf, reasonOfStatus } from "@/apiErrors.js";
import AppearanceSettings from "@/components/AppearanceSettings.vue";
import AwayPeriodSettings from "@/components/AwayPeriodSettings.vue";
import BasePage from "@/components/BasePage.vue";
import BaseState from "@/components/BaseState.vue";
import DigestSettings from "@/components/DigestSettings.vue";
import InstallCard from "@/components/InstallCard.vue";
import InviteLinks from "@/components/InviteLinks.vue";
import MembersSettings from "@/components/MembersSettings.vue";
import {
  DAYS,
  apiFieldErrors,
  checkForm,
  setAvailable,
  toBody,
  toForm,
} from "@/memberPreferences.js";
import { useAuthStore } from "@/stores/auth.js";
import { useHouseholdStore } from "@/stores/household.js";
import { useInstallStore } from "@/stores/install.js";

const { t } = useI18n();
const auth = useAuthStore();
const household = useHouseholdStore();
const install = useInstallStore();

const form = ref(null);
const errors = ref({}); // translation keys by day, "digestTime" or "timeBudget"
const saveReason = ref(null); // the reason key of a failed save without field errors
const pending = ref(false);
const saved = ref(false);

// Filled on each load only: a language saved by the switcher replaces the store's profile, and
// must not reset budget edits that are not saved yet.
watch(
  () => household.state,
  (state) => {
    if (state === "loaded") {
      form.value = toForm(household.profile);
    }
  },
  { immediate: true },
);

const errorText = (key) => (key ? [t(key)] : []);
const dayName = (day) => t(`pages.settings.preferences.days.${day}`);

function toggle(day, on) {
  form.value.days[day] = setAvailable(form.value.days[day], on);
}

async function save() {
  // :loading only blocks clicks; Enter in a field submits again.
  if (pending.value) {
    return;
  }
  saved.value = false;
  saveReason.value = null;
  errors.value = checkForm(form.value);
  if (Object.keys(errors.value).length > 0) {
    return;
  }
  pending.value = true;
  try {
    form.value = toForm(await household.updateProfile(toBody(form.value)));
    saved.value = true;
  } catch (error) {
    // The entered values stay, so the member corrects them instead of typing again (R7).
    const fieldErrors = apiFieldErrors(error?.fields);
    if (fieldErrors) {
      errors.value = fieldErrors;
    } else {
      saveReason.value = reasonOf(error);
    }
  } finally {
    pending.value = false;
  }
}

// Through the store, so the guard and the shell see the same state (R11).
function retry() {
  return household.ensureLoaded(auth.user.uid);
}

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
      <h2 class="text-h6 mb-2">{{ t("pages.settings.preferences.title") }}</h2>
      <BaseState
        v-if="household.state === 'idle' || household.state === 'loading'"
        type="loading"
      />
      <template v-else-if="household.state === 'error'">
        <BaseState
          type="error"
          :message="t('pages.settings.preferences.loadError')"
          :reason="reasonOfStatus(household.errorStatus)"
        />
        <v-btn
          color="primary"
          min-height="44"
          data-testid="preferences-retry"
          @click="retry"
        >
          {{ t("pages.settings.preferences.retry") }}
        </v-btn>
      </template>
      <form v-else-if="form" novalidate @submit.prevent="save">
        <p class="mb-4">{{ t("pages.settings.preferences.intro") }}</p>
        <div
          v-for="day in DAYS"
          :key="day"
          class="day-row"
          :data-testid="`day-${day}`"
        >
          <span class="day-name">{{ dayName(day) }}</span>
          <v-switch
            :model-value="form.days[day].available"
            :label="t('pages.settings.preferences.available')"
            :aria-label="
              t('pages.settings.preferences.availableOn', { day: dayName(day) })
            "
            color="primary"
            density="comfortable"
            hide-details
            :data-testid="`available-${day}`"
            @update:model-value="toggle(day, $event)"
          />
          <v-text-field
            v-model="form.days[day].minutes"
            type="number"
            min="0"
            max="600"
            :suffix="t('pages.settings.preferences.minutesSuffix')"
            :aria-label="
              t('pages.settings.preferences.minutesLabel', {
                day: dayName(day),
              })
            "
            :disabled="!form.days[day].available"
            :error-messages="errorText(errors[day])"
            density="comfortable"
            :data-testid="`minutes-${day}`"
          />
        </div>
        <p
          v-if="errors.timeBudget"
          class="text-error mb-4"
          data-testid="budget-error"
        >
          {{ t(errors.timeBudget) }}
        </p>
        <v-text-field
          v-model="form.digestTime"
          type="time"
          :label="t('pages.settings.preferences.digestTime')"
          :hint="t('pages.settings.preferences.digestHint')"
          persistent-hint
          :error-messages="errorText(errors.digestTime)"
          class="mb-4"
          data-testid="digest-time"
        />
        <v-btn
          type="submit"
          color="primary"
          min-height="44"
          :loading="pending"
          data-testid="save-preferences"
        >
          {{ t("pages.settings.preferences.save") }}
        </v-btn>
        <p v-if="saved" role="status" class="mt-2" data-testid="saved">
          {{ t("pages.settings.preferences.saved") }}
        </p>
        <v-alert
          v-if="saveReason"
          type="error"
          variant="tonal"
          class="mt-4"
          data-testid="save-error"
        >
          {{ t("pages.settings.preferences.saveError") }} {{ t(saveReason) }}
        </v-alert>
      </form>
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

<style scoped>
/* Name, switch and minutes on one line from 600px; stacked on a 360px phone (VUE-6). */
.day-row {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  column-gap: 1rem;
}

.day-row .v-text-field {
  grid-column: 1 / -1;
}

@media (min-width: 600px) {
  .day-row {
    grid-template-columns: 8rem auto minmax(8rem, 12rem);
  }

  .day-row .v-text-field {
    grid-column: auto;
  }
}
</style>
