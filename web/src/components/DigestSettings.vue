<script setup>
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import DigestScheduleForm from "@/components/DigestScheduleForm.vue";
import {
  disablePush,
  enablePush,
  pushRegistration,
  saveSubscription,
} from "@/push.js";
import { useHouseholdStore } from "@/stores/household.js";

const { t } = useI18n();
const household = useHouseholdStore();

const registration = ref(null); // null: no push path on this device (R5)
const subscription = ref(null); // the switch is on exactly when there is one (R1)
const checked = ref(false);
const busy = ref(false);
const message = ref(null); // a key under pages.settings.notifications.push

onMounted(async () => {
  registration.value = await pushRegistration();
  subscription.value = await registration.value?.pushManager
    .getSubscription()
    .catch(() => null);
  if (subscription.value) {
    // Saved again on each visit: heals a copy the API removed (R6). The switch appears after the
    // save, so a tap cannot race it.
    try {
      await saveSubscription(subscription.value);
    } catch {
      message.value = "saveError"; // the switch stays on: the browser is still subscribed
    }
  }
  checked.value = true;
});

async function toggle(on) {
  if (busy.value) {
    return;
  }
  busy.value = true;
  message.value = null;
  try {
    if (on) {
      // The permission prompt must be the first await of the tap (R2).
      const answer = await enablePush();
      if (answer.result === "on") {
        subscription.value = answer.subscription;
      } else {
        // denied, unavailable and failed have a message; dismissed: the member closed the prompt.
        message.value = answer.result === "dismissed" ? null : answer.result;
      }
    } else {
      try {
        await disablePush(subscription.value);
        subscription.value = null;
      } catch {
        message.value = "removeError"; // the subscription stays: the switch stays on (R4)
      }
    }
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("pages.settings.notifications.title") }}</h2>
  <template v-if="checked">
    <p v-if="!registration" data-testid="push-unsupported">
      {{ t("pages.settings.notifications.unsupported") }}
    </p>
    <v-switch
      v-else
      :model-value="!!subscription"
      :label="t('pages.settings.notifications.deviceSwitch')"
      :loading="busy"
      :disabled="busy"
      color="primary"
      min-height="44"
      hide-details
      data-testid="push-switch"
      @update:model-value="toggle"
    />
    <v-alert
      v-if="message"
      type="error"
      variant="tonal"
      role="alert"
      class="mt-2"
      data-testid="push-message"
    >
      {{ t(`pages.settings.notifications.push.${message}`) }}
    </v-alert>
  </template>
  <!-- With or without push on this device, so they can be set first (R1); only with a loaded profile. -->
  <DigestScheduleForm v-if="household.state === 'loaded'" class="mt-4" />
</template>
