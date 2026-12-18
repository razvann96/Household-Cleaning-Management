<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { get } from "@/api/http.js";
import { reasonOf } from "@/apiErrors.js";
import {
  checkRange,
  inSpread,
  rangeBody,
  statusOf,
  toDate,
} from "@/awayPeriod.js";
import { todayIn } from "@/days.js";
import { formatDay } from "@/planActions.js";
import { useHouseholdStore } from "@/stores/household.js";

const { t, locale } = useI18n();
const household = useHouseholdStore();

const range = ref([]); // the picker's Dates
const error = ref(null); // a key under away.settings.errors, shown under the field (R3)
const failure = ref(null); // { key, reason } of a failed save or clear (R8)
const pending = ref(false);
const saved = ref(false);
const timezone = ref(null); // the household's zone; never the browser's (D29)

const away = computed(() => household.profile?.away ?? null);
// The status reads the UTC day until the zone is known; the hint waits for the zone (R5).
const today = computed(() => todayIn(timezone.value ?? "UTC"));
const status = computed(() => statusOf(away.value, today.value));
const spreading = computed(
  () => !!(timezone.value && away.value && inSpread(away.value, today.value)),
);

function fill() {
  range.value = away.value
    ? [toDate(away.value.from), toDate(away.value.to)]
    : [];
}

// Also after a Retry of the profile load; a save refills it itself.
watch(
  () => household.state,
  (state) => {
    if (state === "loaded") {
      fill();
    }
  },
  { immediate: true },
);

onMounted(async () => {
  if (!household.currentId) {
    return;
  }
  try {
    const answer = await get(`/households/${household.currentId}`);
    timezone.value = answer?.timezone ?? null;
  } catch {
    // Without the zone only the hint is missing; the rules use the UTC day (D135).
  }
});

// One request at a time: :loading only blocks clicks, Enter in the field submits again (R8).
async function send(body, failKey) {
  pending.value = true;
  saved.value = false;
  failure.value = null;
  try {
    await household.updateProfile(body);
    fill();
    saved.value = true;
  } catch (failed) {
    // The API's own text is developer text (VUE-5); the picked range stays (R3).
    if (failed?.fields?.away) {
      error.value = "away.settings.errors.invalid";
    } else {
      failure.value = { key: failKey, reason: reasonOf(failed) };
    }
  } finally {
    pending.value = false;
  }
}

function save() {
  if (pending.value) {
    return;
  }
  // An earlier result never shows next to a new field error (KI-vacation-mode-ui-1).
  saved.value = false;
  failure.value = null;
  error.value = checkRange(range.value, todayIn("UTC"));
  if (!error.value) {
    send(rangeBody(range.value), "away.settings.saveError");
  }
}

function clear() {
  if (!pending.value) {
    error.value = null;
    send({ away: null }, "away.settings.clearError");
  }
}
</script>

<template>
  <h2 class="text-h6 mb-2">{{ t("away.settings.title") }}</h2>
  <p class="mb-4" data-testid="away-current">
    <template v-if="away">
      {{
        t("away.settings.period", {
          from: formatDay(away.from, locale),
          to: formatDay(away.to, locale),
        })
      }}
      · {{ t(`away.settings.status.${status}`) }}
    </template>
    <template v-else>{{ t("away.settings.none") }}</template>
  </p>
  <form novalidate @submit.prevent="save">
    <v-date-input
      v-model="range"
      multiple="range"
      :label="t('away.settings.label')"
      :hint="t('away.settings.rangeHint')"
      persistent-hint
      :error-messages="error ? [t(error)] : []"
      data-testid="away-range"
      @update:model-value="error = null"
    />
    <div class="d-flex flex-wrap ga-2">
      <v-btn
        type="submit"
        color="primary"
        min-height="44"
        :loading="pending"
        :disabled="pending"
        data-testid="away-save"
      >
        {{ t("away.settings.save") }}
      </v-btn>
      <v-btn
        v-if="away"
        variant="tonal"
        min-height="44"
        :loading="pending"
        :disabled="pending"
        data-testid="away-clear"
        @click="clear"
      >
        {{ t("away.settings.clear") }}
      </v-btn>
    </div>
    <p
      v-if="spreading"
      class="mt-2 text-medium-emphasis"
      data-testid="away-hint"
    >
      {{ t("away.settings.spreadHint") }}
    </p>
    <p v-if="saved" role="status" class="mt-2" data-testid="away-saved">
      {{ t("away.settings.saved") }}
    </p>
    <v-alert
      v-if="failure"
      type="error"
      variant="tonal"
      class="mt-4"
      data-testid="away-failure"
    >
      {{ t(failure.key) }} {{ t(failure.reason) }}
    </v-alert>
  </form>
</template>
