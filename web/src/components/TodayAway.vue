<script setup>
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { failureMessage } from "@/apiErrors.js";
import { backBody } from "@/awayPeriod.js";
import { todayIn } from "@/days.js";
import { formatDay } from "@/planActions.js";
import { useHouseholdStore } from "@/stores/household.js";

const props = defineProps({
  away: { type: Object, required: true }, // { from, to } of the plan
  day: { type: String, required: true }, // the plan's day, in the household's zone (D100)
});
const emit = defineEmits(["back"]);

const { t, locale } = useI18n();
const household = useHouseholdStore();

const pending = ref(false);
const message = ref(null); // { key, reason } of a failed "I'm back" (R8)

async function back() {
  if (pending.value) {
    return;
  }
  pending.value = true;
  message.value = null;
  try {
    await household.updateProfile(
      backBody(props.away, props.day, todayIn("UTC")),
    );
    emit("back");
  } catch (error) {
    message.value = failureMessage("away.today.error", error);
  } finally {
    pending.value = false;
  }
}
</script>

<template>
  <div data-testid="away-today">
    <p class="mb-4">
      {{ t("away.today.message", { to: formatDay(away.to, locale) }) }}
    </p>
    <v-btn
      color="primary"
      min-height="44"
      :loading="pending"
      :disabled="pending"
      data-testid="away-back"
      @click="back"
    >
      {{ t("away.today.back") }}
    </v-btn>
    <v-alert
      v-if="message"
      type="error"
      :icon="false"
      variant="tonal"
      class="mt-4"
      data-testid="away-error"
    >
      {{ t(message.key) }} {{ t(message.reason) }}
    </v-alert>
  </div>
</template>
